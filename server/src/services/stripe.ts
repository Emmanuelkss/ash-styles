/**
 * Online payments with Stripe Checkout.
 *
 * Flow: the booking is created as PENDING_PAYMENT with a short hold on the
 * slot, the client pays on Stripe's hosted page, and the signed webhook
 * (never the browser redirect) confirms the payment, the booking, the
 * receipt and the emails. Card data never touches this server.
 */
import Stripe from "stripe";
import type { PaymentKind, Prisma } from "@prisma/client";
import { env } from "../config/env.js";
import { badRequest, notFound } from "../lib/errors.js";
import { logger } from "../lib/logger.js";
import { prisma } from "../lib/prisma.js";
import { decryptToken } from "../lib/tokens.js";
import { isSlotAvailable } from "./availability.js";
import { restoreReward } from "./loyalty.js";
import { notifyBookingCreated, notifyRefund, paidCents, sendReceiptEmail } from "./notifications.js";
import { createReceipt } from "./receipts.js";
import { getSettings } from "./settings.js";

let client: Stripe | null = null;

/** The Stripe client, or null when online payments are not configured. */
export function stripe(): Stripe | null {
  if (!env.stripeEnabled) return null;
  client ??= new Stripe(env.STRIPE_SECRET_KEY!, { maxNetworkRetries: 2, appInfo: { name: "Ash Styles" } });
  return client;
}

/** For tests: inject a fake client. */
export function setStripeClient(c: Stripe | null) {
  client = c;
}

function requireStripe(): Stripe {
  const s = stripe();
  if (!s) throw badRequest("ONLINE_PAYMENTS_DISABLED", "Online payments are not available right now");
  return s;
}

const PAID = ["SUCCEEDED", "PARTIALLY_REFUNDED", "REFUNDED"] as const;

/** Stripe needs at least 30 minutes for a Checkout Session to expire. */
export const holdMinutes = (configured: number) => Math.max(30, configured);

export type CheckoutKind = Extract<PaymentKind, "DEPOSIT" | "FULL" | "BALANCE">;

/**
 * Creates a Stripe Checkout Session for an appointment and a pending Payment.
 * DEPOSIT / FULL are paid at booking; BALANCE is the remaining amount later.
 */
const MAX_HOLD_MS = 3 * 60 * 60 * 1000;

export async function createCheckout(appointmentId: string, kind: CheckoutKind, opts: { returnToken?: string; returnTo?: "confirmed" | "manage" } = {}) {
  const s = requireStripe();
  const settings = await getSettings();
  const a = await prisma.appointment.findUnique({ where: { id: appointmentId }, include: { customer: true, payments: true } });
  if (!a) throw notFound("Appointment not found");

  const paid = paidCents(a);
  const balance = a.totalCents + a.lateFeeCents - paid;
  let amount: number;
  if (kind === "BALANCE") {
    if (!["CONFIRMED", "COMPLETED"].includes(a.status)) throw badRequest("INVALID_STATUS", "This booking cannot be paid online");
    if (!settings.allowOnlineBalance) throw badRequest("ONLINE_BALANCE_DISABLED", "Please pay the balance at your appointment");
    amount = balance;
  } else {
    if (a.status !== "PENDING_PAYMENT") throw badRequest("INVALID_STATUS", "This booking is not waiting for a payment");
    const holdOver = a.holdExpiresAt && a.holdExpiresAt.getTime() < Date.now() + 60_000;
    // Retrying extends the hold by 30 min each time: cap it so a slot can't be held forever.
    if (holdOver || Date.now() - a.createdAt.getTime() > MAX_HOLD_MS) throw badRequest("HOLD_EXPIRED", "This reservation has expired. Please book again.");
    // A retry keeps the original choice (deposit or full payment).
    const first = [...a.payments].filter((p) => p.kind === "DEPOSIT" || p.kind === "FULL").sort((x, y) => x.createdAt.getTime() - y.createdAt.getTime())[0];
    if (first) kind = first.kind as CheckoutKind;
    amount = kind === "FULL" ? balance : Math.min(a.depositCents || balance, balance);
  }
  if (amount < 50) throw badRequest("NOTHING_TO_PAY", "There is nothing left to pay");

  // The new payment exists before older checkouts are closed, so their "expired" webhook never frees the slot.
  const payment = await prisma.payment.create({
    data: { appointmentId: a.id, customerId: a.customerId, kind, provider: "STRIPE", status: "PENDING", amountCents: amount, currency: settings.currency },
  });
  // Close any earlier unfinished checkout for this booking so only one can succeed.
  for (const p of a.payments.filter((p) => p.status === "PENDING" && p.stripeCheckoutSessionId)) {
    await s.checkout.sessions.expire(p.stripeCheckoutSessionId!).catch(() => undefined);
    await prisma.payment.update({ where: { id: p.id }, data: { status: "CANCELLED" } });
  }

  const token = opts.returnToken ?? decryptToken(a.manageTokenEnc);
  const tokenQs = token ? `token=${encodeURIComponent(token)}&` : "";
  const base = env.APP_URL.replace(/\/$/, "");
  const success = opts.returnTo === "manage" ? `${base}/booking/manage/${a.reference}?${tokenQs}payment=success` : `${base}/booking/confirmed/${a.reference}?${tokenQs}payment=success`;
  const cancel = `${base}/booking/manage/${a.reference}?${tokenQs}payment=cancelled`;
  const fr = a.locale === "fr";
  const label = { DEPOSIT: fr ? "Dépôt" : "Deposit", FULL: fr ? "Paiement complet" : "Full payment", BALANCE: fr ? "Solde" : "Balance" }[kind];
  const service = fr ? a.serviceNameFr : a.serviceNameEn;
  const metadata = { appointmentId: a.id, paymentId: payment.id, reference: a.reference, kind };

  // Stripe needs 30 min minimum; for a deposit the slot stays held for as long as the checkout is open.
  const minExpiry = Math.floor(Date.now() / 1000) + 30 * 60 + 10;
  const expiresAt = kind === "BALANCE" ? minExpiry + 30 * 60 : Math.max(minExpiry, Math.floor((a.holdExpiresAt?.getTime() ?? 0) / 1000));
  if (kind !== "BALANCE") await prisma.appointment.update({ where: { id: a.id }, data: { holdExpiresAt: new Date(expiresAt * 1000) } });

  const session = await s.checkout.sessions.create(
    {
      mode: "payment",
      locale: fr ? "fr-CA" : "en",
      customer_email: a.customer.email,
      client_reference_id: a.reference,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: settings.currency,
            unit_amount: amount,
            product_data: { name: `${label} · ${service}`, description: `${settings.businessName} · ${a.reference}` },
          },
        },
      ],
      metadata,
      payment_intent_data: { metadata, description: `${settings.businessName} ${a.reference} (${label})` },
      expires_at: expiresAt,
      success_url: success,
      cancel_url: cancel,
    },
    { idempotencyKey: `checkout-${payment.id}` },
  );

  await prisma.payment.update({ where: { id: payment.id }, data: { stripeCheckoutSessionId: session.id } });
  return { url: session.url!, sessionId: session.id, paymentId: payment.id };
}

/* ---------------- Webhooks ---------------- */

export function constructEvent(rawBody: Buffer, signature: string | undefined): Stripe.Event {
  const s = requireStripe();
  if (!signature) throw badRequest("NO_SIGNATURE", "Missing Stripe signature");
  try {
    return s.webhooks.constructEvent(rawBody, signature, env.STRIPE_WEBHOOK_SECRET!);
  } catch {
    throw badRequest("BAD_SIGNATURE", "Invalid Stripe signature");
  }
}

/** Processes a verified event once (events are recorded by id). */
export async function handleStripeEvent(event: Stripe.Event) {
  const seen = await prisma.stripeEvent.findUnique({ where: { id: event.id } });
  if (seen) return { duplicate: true };

  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.payment_status === "paid") await onCheckoutPaid(session);
      break;
    }
    case "checkout.session.async_payment_failed": {
      const session = event.data.object as Stripe.Checkout.Session;
      await prisma.payment.updateMany({ where: { stripeCheckoutSessionId: session.id, status: "PENDING" }, data: { status: "FAILED", failureMessage: "Payment failed" } });
      break;
    }
    case "checkout.session.expired": {
      const session = event.data.object as Stripe.Checkout.Session;
      await onCheckoutExpired(session);
      break;
    }
    case "charge.refunded":
    case "charge.refund.updated":
    case "refund.updated":
    case "refund.failed": {
      const obj = event.data.object as Stripe.Charge | Stripe.Refund;
      const pi = typeof obj.payment_intent === "string" ? obj.payment_intent : obj.payment_intent?.id;
      if (pi) await syncRefunds(pi);
      break;
    }
    default:
      break;
  }

  await prisma.stripeEvent.create({ data: { id: event.id, type: event.type } }).catch(() => undefined);
  return { duplicate: false };
}

async function cardDescription(paymentIntentId: string | null) {
  if (!paymentIntentId) return { method: "Carte", chargeId: null as string | null };
  try {
    const pi = await requireStripe().paymentIntents.retrieve(paymentIntentId, { expand: ["latest_charge"] });
    const charge = pi.latest_charge as Stripe.Charge | null;
    const card = charge?.payment_method_details?.card;
    const brand = card?.brand ? card.brand.charAt(0).toUpperCase() + card.brand.slice(1) : null;
    const wallet = card?.wallet?.type ? ` (${card.wallet.type.replace("_", " ")})` : "";
    return { method: brand ? `${brand} •••• ${card!.last4}${wallet}` : (charge?.payment_method_details?.type ?? "Carte"), chargeId: charge?.id ?? null };
  } catch (err) {
    logger.warn({ err }, "could not read card details");
    return { method: "Carte", chargeId: null };
  }
}

async function onCheckoutPaid(session: Stripe.Checkout.Session) {
  const payment = await prisma.payment.findFirst({
    where: { OR: [{ stripeCheckoutSessionId: session.id }, { id: session.metadata?.paymentId ?? "-" }] },
    include: { appointment: true },
  });
  if (!payment) {
    logger.error({ session: session.id }, "paid checkout without a matching payment");
    return;
  }
  if (PAID.includes(payment.status as (typeof PAID)[number])) return;

  const piId = typeof session.payment_intent === "string" ? session.payment_intent : (session.payment_intent?.id ?? null);
  const { method, chargeId } = await cardDescription(piId);
  const settings = await getSettings();
  const a = payment.appointment;

  const outcome = await prisma.$transaction(
    async (tx: Prisma.TransactionClient) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${4_281_337})`;
      // Re-read under the lock: Stripe can deliver the same payment twice at once.
      const fresh = await tx.payment.findUniqueOrThrow({ where: { id: payment.id } });
      if (PAID.includes(fresh.status as (typeof PAID)[number])) return null;
      const a = await tx.appointment.findUniqueOrThrow({ where: { id: payment.appointmentId } });
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: "SUCCEEDED", paidAt: new Date(), stripePaymentIntentId: piId, stripeChargeId: chargeId, methodDescription: method, amountCents: session.amount_total ?? payment.amountCents },
      });
      let confirmed = false;
      let lateAndTaken = false;
      if (a.status === "PENDING_PAYMENT") {
        await tx.appointment.update({ where: { id: a.id }, data: { status: "CONFIRMED", holdExpiresAt: null } });
        confirmed = true;
      } else if (a.status === "EXPIRED" && payment.kind !== "BALANCE") {
        // Paid after the hold ran out: keep the booking if the time is still free.
        const duration = Math.round((a.endAt.getTime() - a.startAt.getTime()) / 60_000);
        if (await isSlotAvailable(a.startAt, duration, settings, { db: tx, excludeAppointmentId: a.id, ignoreRules: true })) {
          await tx.appointment.update({ where: { id: a.id }, data: { status: "CONFIRMED", holdExpiresAt: null, cancelledAt: null, cancelledBy: null } });
          confirmed = true;
        } else lateAndTaken = true;
      }
      const receipt = await createReceipt(tx, payment.id);
      return { receipt, confirmed, lateAndTaken };
    },
    { timeout: 20_000 },
  );
  if (!outcome) return;

  if (outcome.lateAndTaken && piId) {
    // The slot was given to someone else meanwhile: refund automatically.
    logger.warn({ reference: a.reference }, "late payment for a released slot, refunding");
    await refundStripePayment(payment.id, session.amount_total ?? payment.amountCents, "Créneau déjà réservé (paiement reçu après expiration)", "system").catch((err) =>
      logger.error({ err }, "automatic refund failed"),
    );
  }
  if (outcome.confirmed) notifyBookingCreated(a.id).catch((err) => logger.error({ err }, "booking email failed"));
  sendReceiptEmail(outcome.receipt.number).catch((err) => logger.error({ err }, "receipt email failed"));
}

/**
 * Backup for a late or failed webhook: asks Stripe directly about this booking's open checkouts
 * (called when the customer is waiting on the confirmation page). Safe to repeat.
 */
export async function reconcileCheckouts(appointmentId: string) {
  const s = stripe();
  if (!s) return;
  const pending = await prisma.payment.findMany({
    where: { appointmentId, provider: "STRIPE", status: "PENDING", stripeCheckoutSessionId: { not: null }, createdAt: { gt: new Date(Date.now() - 6 * 3600_000) } },
  });
  for (const p of pending) {
    try {
      const session = await s.checkout.sessions.retrieve(p.stripeCheckoutSessionId!);
      if (session.payment_status === "paid") await onCheckoutPaid(session);
      else if (session.status === "expired") await onCheckoutExpired(session);
    } catch (err) {
      logger.warn({ err, paymentId: p.id }, "could not check the checkout with Stripe");
    }
  }
}

async function onCheckoutExpired(session: Stripe.Checkout.Session) {
  const payment = await prisma.payment.findFirst({ where: { stripeCheckoutSessionId: session.id } });
  if (!payment || payment.status !== "PENDING") return;
  await prisma.$transaction(async (tx) => {
    await tx.payment.update({ where: { id: payment.id }, data: { status: "CANCELLED" } });
    const a = await tx.appointment.findUniqueOrThrow({ where: { id: payment.appointmentId } });
    const stillPending = await tx.payment.count({ where: { appointmentId: a.id, status: { in: ["PENDING", ...PAID] } } });
    if (a.status === "PENDING_PAYMENT" && stillPending === 0 && (!a.holdExpiresAt || a.holdExpiresAt.getTime() <= Date.now() + 60_000)) {
      await tx.appointment.update({ where: { id: a.id }, data: { status: "EXPIRED", cancelledBy: "system", cancelledAt: new Date() } });
      await restoreReward(tx, a.id);
    }
  });
}

/* ---------------- Refunds ---------------- */

/** Refunds (part of) a card payment through Stripe. The webhook keeps everything in sync. */
export async function refundStripePayment(paymentId: string, amountCents: number, reason: string | undefined, initiatedBy: "admin" | "system" = "admin") {
  const s = requireStripe();
  const p = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!p) throw notFound("Payment not found");
  if (p.provider !== "STRIPE" || !p.stripePaymentIntentId) throw badRequest("NOT_ONLINE", "This payment was not made online");
  const refundable = p.amountCents - p.refundedCents;
  if (amountCents <= 0 || amountCents > refundable) throw badRequest("INVALID_AMOUNT", `You can refund up to ${(refundable / 100).toFixed(2)}`);

  const local = await prisma.refund.create({ data: { paymentId: p.id, amountCents, status: "PENDING", reason, initiatedBy } });
  try {
    const r = await s.refunds.create(
      { payment_intent: p.stripePaymentIntentId, amount: amountCents, metadata: { paymentId: p.id, refundId: local.id }, reason: "requested_by_customer" },
      { idempotencyKey: `refund-${local.id}` },
    );
    await prisma.refund.update({ where: { id: local.id }, data: { stripeRefundId: r.id } });
    await syncRefunds(p.stripePaymentIntentId);
  } catch (err) {
    await prisma.refund.update({ where: { id: local.id }, data: { status: "FAILED" } });
    logger.error({ err }, "stripe refund failed");
    throw badRequest("REFUND_FAILED", err instanceof Error ? err.message : "Refund failed");
  }
  return prisma.refund.findUniqueOrThrow({ where: { id: local.id } });
}

const refundStatus = (s: string | null) => (s === "succeeded" ? "SUCCEEDED" : s === "failed" || s === "canceled" ? "FAILED" : "PENDING") as "SUCCEEDED" | "FAILED" | "PENDING";

/** Mirrors Stripe's refunds for a payment intent into the database (idempotent). */
export async function syncRefunds(paymentIntentId: string) {
  const s = requireStripe();
  const payment = await prisma.payment.findFirst({ where: { stripePaymentIntentId: paymentIntentId } });
  if (!payment) return;
  const list = await s.refunds.list({ payment_intent: paymentIntentId, limit: 100 });
  const newlySucceeded: string[] = [];
  for (const r of list.data) {
    const status = refundStatus(r.status);
    const existing =
      (await prisma.refund.findUnique({ where: { stripeRefundId: r.id } })) ??
      (r.metadata?.refundId ? await prisma.refund.findUnique({ where: { id: r.metadata.refundId } }) : null);
    if (existing) {
      if (existing.status !== status || !existing.stripeRefundId) {
        await prisma.refund.update({ where: { id: existing.id }, data: { status, stripeRefundId: r.id } });
        if (status === "SUCCEEDED" && existing.status !== "SUCCEEDED") newlySucceeded.push(existing.id);
      }
    } else {
      // Refund made directly in the Stripe dashboard.
      const created = await prisma.refund.create({ data: { paymentId: payment.id, amountCents: r.amount, status, stripeRefundId: r.id, reason: r.reason ?? "Stripe", initiatedBy: "stripe-dashboard" } });
      if (status === "SUCCEEDED") newlySucceeded.push(created.id);
    }
  }
  const refunded = list.data.filter((r) => r.status === "succeeded").reduce((sum, r) => sum + r.amount, 0);
  await prisma.payment.update({
    where: { id: payment.id },
    data: { refundedCents: refunded, status: refunded <= 0 ? "SUCCEEDED" : refunded >= payment.amountCents ? "REFUNDED" : "PARTIALLY_REFUNDED" },
  });
  for (const id of newlySucceeded) notifyRefund(id).catch((err) => logger.error({ err }, "refund email failed"));
}
