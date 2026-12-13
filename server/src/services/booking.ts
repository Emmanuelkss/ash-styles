import type { Appointment, Prisma } from "@prisma/client";
import { badRequest, conflict, notFound } from "../lib/errors.js";
import { logger } from "../lib/logger.js";
import { prisma } from "../lib/prisma.js";
import { bookingReference, encryptToken, randomToken, sha256 } from "../lib/tokens.js";
import { isSlotAvailable } from "./availability.js";
import { restoreReward, awardStamp } from "./loyalty.js";
import { notifyBookingConfirmed, notifyBookingCreated, notifyCancelled, notifyRescheduled, paidCents, sendReceiptEmail } from "./notifications.js";
import { buildQuote, type Quote, type QuoteInput } from "./pricing.js";
import { createReceipt } from "./receipts.js";
import { getSettings, lateFeeTiers } from "./settings.js";

const BOOKING_LOCK_KEY = 4_281_337; // one booking at a time → no double booking

export interface CustomerInput {
  fullName: string;
  email: string;
  phone: string;
  locale: "fr" | "en";
  marketingOptIn?: boolean;
}

export interface CreateBookingInput extends QuoteInput {
  startAt: Date;
  notes?: string | null;
  customer: CustomerInput;
}

async function resolveCustomer(tx: Prisma.TransactionClient, input: CustomerInput, userId?: string) {
  const email = input.email.trim().toLowerCase();
  if (userId) {
    const existing = await tx.customer.findUnique({ where: { userId } });
    if (existing) {
      return tx.customer.update({ where: { id: existing.id }, data: { fullName: input.fullName, phone: input.phone, locale: input.locale } });
    }
    const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
    const byEmail = await tx.customer.findUnique({ where: { email: user.email } });
    if (byEmail && !byEmail.userId && !user.emailVerifiedAt)
      throw badRequest("VERIFY_EMAIL_FIRST", "Please confirm your email address first (check your inbox), then book again.");
    if (byEmail && !byEmail.userId) return tx.customer.update({ where: { id: byEmail.id }, data: { userId, fullName: input.fullName, phone: input.phone } });
    return tx.customer.create({ data: { userId, email: user.email, fullName: input.fullName, phone: input.phone, locale: input.locale } });
  }
  const byEmail = await tx.customer.findUnique({ where: { email } });
  if (byEmail) {
    // Never let a guest overwrite the profile of a registered account.
    if (byEmail.userId) return byEmail;
    return tx.customer.update({
      where: { id: byEmail.id },
      data: { fullName: input.fullName, phone: input.phone, locale: input.locale, marketingOptIn: input.marketingOptIn || byEmail.marketingOptIn },
    });
  }
  return tx.customer.create({ data: { email, fullName: input.fullName, phone: input.phone, locale: input.locale, marketingOptIn: Boolean(input.marketingOptIn) } });
}

export interface CreatedBooking {
  appointment: Appointment;
  quote: Quote;
  manageToken: string;
}

/**
 * Creates a booking. Without online payments the slot is reserved as
 * REQUESTED and the owner confirms it once the deposit is received.
 */
export async function createBooking(input: CreateBookingInput, opts: { userId?: string; admin?: boolean; status?: "REQUESTED" | "CONFIRMED"; online?: boolean } = {}): Promise<CreatedBooking> {
  const settings = await getSettings();
  const holdUntil = new Date(Date.now() + Math.max(30, settings.holdMinutes) * 60_000);
  const manageToken = randomToken(24);

  const result = await prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${BOOKING_LOCK_KEY})`;
      const customer = await resolveCustomer(tx, input.customer, opts.userId);
      const quote = await buildQuote(input, settings, { db: tx, loyaltyRewardsAvailable: customer.loyaltyRewards });

      if (!opts.admin && input.startAt.getTime() < Date.now()) throw badRequest("PAST_SLOT", "This time is in the past");
      const free = await isSlotAvailable(input.startAt, quote.durationMinutes, settings, { db: tx, ignoreRules: opts.admin });
      if (!free) throw conflict("SLOT_TAKEN", "This time slot is no longer available. Please choose another one.");

      // Online payments: hold the slot while the client pays on Stripe.
      const status = opts.status ?? (quote.dueNowCents === 0 ? "CONFIRMED" : opts.online ? "PENDING_PAYMENT" : "REQUESTED");
      const appointment = await tx.appointment.create({
        data: {
          reference: bookingReference(),
          customerId: customer.id,
          serviceId: quote.serviceId,
          status,
          holdExpiresAt: status === "PENDING_PAYMENT" ? holdUntil : null,
          startAt: input.startAt,
          endAt: new Date(input.startAt.getTime() + quote.durationMinutes * 60_000),
          notes: input.notes?.trim() || null,
          locale: input.customer.locale,
          serviceNameFr: quote.serviceNameFr,
          serviceNameEn: quote.serviceNameEn,
          subtotalCents: quote.subtotalCents,
          discountCents: quote.discountCents,
          discountLabel: quote.discountLabel,
          taxCents: quote.taxCents,
          totalCents: quote.totalCents,
          depositCents: quote.depositCents,
          payInFull: quote.payInFull,
          promotionId: quote.promotionId,
          loyaltyRewardUsed: quote.loyaltyRewardUsed,
          manageTokenHash: sha256(manageToken),
          manageTokenEnc: encryptToken(manageToken),
          options: {
            create: quote.options.map((o) => ({
              optionId: o.optionId,
              groupNameFr: o.groupNameFr,
              groupNameEn: o.groupNameEn,
              nameFr: o.nameFr,
              nameEn: o.nameEn,
              priceCents: o.priceCents,
              durationDeltaMinutes: o.durationDeltaMinutes,
            })),
          },
        },
      });
      if (quote.loyaltyRewardUsed) await tx.customer.update({ where: { id: customer.id }, data: { loyaltyRewards: { decrement: 1 } } });
      if (quote.promotionId) await tx.promotion.update({ where: { id: quote.promotionId }, data: { redemptions: { increment: 1 } } });
      return { appointment, quote };
    },
    // The advisory lock already lets one booking through at a time; Read Committed means each
    // query after the lock sees the bookings that committed while this one was waiting.
    { isolationLevel: "ReadCommitted", maxWait: 10_000, timeout: 15_000 },
  );

  // Online bookings are announced once the payment succeeds (webhook).
  if (result.appointment.status !== "PENDING_PAYMENT") notifyBookingCreated(result.appointment.id, manageToken).catch((err) => logger.error({ err }, "booking email failed"));
  return { ...result, manageToken };
}

export async function findByReference(reference: string) {
  return prisma.appointment.findUnique({
    where: { reference },
    include: {
      customer: true,
      options: true,
      service: { select: { slug: true, imageUrl: true } },
      payments: { include: { receipt: { select: { number: true, issuedAt: true } }, refunds: true }, orderBy: { createdAt: "asc" } },
      review: true,
    },
  });
}

export type FullAppointment = NonNullable<Awaited<ReturnType<typeof findByReference>>>;

/** Access check for the guest "manage booking" link, the owner's account or an admin. */
export function canAccess(a: { manageTokenHash: string; customer: { userId: string | null } }, opts: { token?: string; userId?: string; isAdmin?: boolean }) {
  if (opts.isAdmin) return true;
  if (opts.userId && a.customer.userId === opts.userId) return true;
  if (opts.token && sha256(opts.token) === a.manageTokenHash) return true;
  return false;
}

export function hoursUntil(a: { startAt: Date }) {
  return (a.startAt.getTime() - Date.now()) / 3_600_000;
}

const ACTIVE = ["REQUESTED", "PENDING_PAYMENT", "CONFIRMED"] as const;

export async function cancelAppointment(appointmentId: string, by: "customer" | "admin", reason?: string | null) {
  const settings = await getSettings();
  const a = await prisma.appointment.findUnique({ where: { id: appointmentId }, include: { payments: true } });
  if (!a) throw notFound("Appointment not found");
  if (!ACTIVE.includes(a.status as (typeof ACTIVE)[number])) throw badRequest("NOT_CANCELLABLE", "This appointment can no longer be cancelled");
  if (by === "customer" && a.startAt.getTime() < Date.now()) throw badRequest("NOT_CANCELLABLE", "This appointment has already started");

  await prisma.$transaction(async (tx) => {
    await tx.appointment.update({
      where: { id: a.id },
      data: { status: "CANCELLED", cancelledAt: new Date(), cancelReason: reason ?? null, cancelledBy: by },
    });
    await tx.payment.updateMany({ where: { appointmentId: a.id, status: "PENDING" }, data: { status: "CANCELLED" } });
    // The reward was not used for a real visit: give it back.
    await restoreReward(tx, a.id);
  });

  const late = hoursUntil(a) < settings.cancellationHours;
  notifyCancelled(a.id, 0).catch((err) => logger.error({ err }, "cancel email failed"));
  return { late, paidCents: paidCents(a) };
}

export async function rescheduleAppointment(appointmentId: string, startAt: Date, by: "customer" | "admin") {
  const settings = await getSettings();
  const a = await prisma.appointment.findUnique({ where: { id: appointmentId } });
  if (!a) throw notFound("Appointment not found");
  if (!ACTIVE.includes(a.status as (typeof ACTIVE)[number])) throw badRequest("NOT_RESCHEDULABLE", "This appointment cannot be moved");
  if (by === "customer") {
    if (!settings.allowSelfReschedule) throw badRequest("NOT_RESCHEDULABLE", "Please contact us to move this appointment");
    if (hoursUntil(a) < settings.cancellationHours)
      throw badRequest("TOO_LATE", `Appointments can only be moved online at least ${settings.cancellationHours} h in advance. Please contact us.`);
  }
  const duration = Math.round((a.endAt.getTime() - a.startAt.getTime()) / 60_000);
  await prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${BOOKING_LOCK_KEY})`;
      const free = await isSlotAvailable(startAt, duration, settings, { db: tx, excludeAppointmentId: a.id, ignoreRules: by === "admin" });
      if (!free) throw conflict("SLOT_TAKEN", "This time slot is not available");
      await tx.appointment.update({
        where: { id: a.id },
        data: { startAt, endAt: new Date(startAt.getTime() + duration * 60_000), rescheduledCount: { increment: 1 }, reminderSentAt: null },
      });
    },
    { isolationLevel: "ReadCommitted", maxWait: 10_000 },
  );
  notifyRescheduled(a.id, a.startAt).catch((err) => logger.error({ err }, "reschedule email failed"));
}

export async function confirmAppointment(appointmentId: string) {
  const a = await prisma.appointment.findUnique({ where: { id: appointmentId } });
  if (!a) throw notFound("Appointment not found");
  if (a.status !== "REQUESTED" && a.status !== "PENDING_PAYMENT") throw badRequest("INVALID_STATUS", "Only pending appointments can be confirmed");
  await prisma.appointment.update({ where: { id: a.id }, data: { status: "CONFIRMED", holdExpiresAt: null } });
  notifyBookingConfirmed(a.id).catch((err) => logger.error({ err }, "confirm email failed"));
}

export async function completeAppointment(appointmentId: string, lateTierMinutes?: number | null) {
  const settings = await getSettings();
  const a = await prisma.appointment.findUnique({ where: { id: appointmentId } });
  if (!a) throw notFound("Appointment not found");
  if (a.status !== "CONFIRMED") throw badRequest("INVALID_STATUS", "Only confirmed appointments can be completed");
  let lateFeeCents = 0;
  if (lateTierMinutes) {
    const tier = lateFeeTiers(settings).find((t) => t.minutes === lateTierMinutes);
    if (!tier) throw badRequest("INVALID_LATE_FEE", "Unknown late fee tier");
    lateFeeCents = tier.feeCents;
  }
  await prisma.$transaction(async (tx) => {
    await tx.appointment.update({ where: { id: a.id }, data: { status: "COMPLETED", completedAt: new Date(), lateFeeCents } });
    await awardStamp(tx, a.id);
  });
}

export async function markNoShow(appointmentId: string) {
  const a = await prisma.appointment.findUnique({ where: { id: appointmentId } });
  if (!a) throw notFound("Appointment not found");
  if (a.status !== "CONFIRMED" && a.status !== "REQUESTED") throw badRequest("INVALID_STATUS", "Only upcoming appointments can be marked as no-show");
  await prisma.appointment.update({ where: { id: a.id }, data: { status: "NO_SHOW" } });
}

/**
 * Records a payment received outside the website (Interac e-Transfer, cash,
 * card terminal). Generates and emails a receipt. Confirms a REQUESTED booking.
 */
export async function recordInPersonPayment(appointmentId: string, input: { amountCents: number; kind: "DEPOSIT" | "FULL" | "BALANCE" | "LATE_FEE"; method: string }) {
  const a = await prisma.appointment.findUnique({ where: { id: appointmentId }, include: { payments: true } });
  if (!a) throw notFound("Appointment not found");
  if (a.status === "CANCELLED" || a.status === "EXPIRED") throw badRequest("INVALID_STATUS", "This appointment is cancelled");
  const balance = a.totalCents + a.lateFeeCents - paidCents(a);
  if (input.amountCents <= 0) throw badRequest("INVALID_AMOUNT", "Amount must be positive");
  if (input.amountCents > balance) throw badRequest("INVALID_AMOUNT", "Amount is larger than the remaining balance");

  const { receipt, confirmed } = await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.create({
      data: {
        appointmentId: a.id,
        customerId: a.customerId,
        kind: input.kind,
        provider: "IN_PERSON",
        status: "SUCCEEDED",
        amountCents: input.amountCents,
        methodDescription: input.method,
        paidAt: new Date(),
        currency: (await getSettings(tx)).currency,
      },
    });
    let confirmed = false;
    if (a.status === "REQUESTED" || a.status === "PENDING_PAYMENT") {
      await tx.appointment.update({ where: { id: a.id }, data: { status: "CONFIRMED", holdExpiresAt: null } });
      confirmed = true;
    }
    const receipt = await createReceipt(tx, payment.id);
    return { receipt, confirmed };
  });
  if (confirmed) notifyBookingConfirmed(a.id).catch((err) => logger.error({ err }, "confirm email failed"));
  sendReceiptEmail(receipt.number).catch((err) => logger.error({ err }, "receipt email failed"));
  return receipt;
}

/** Records a refund of an in-person payment (money returned outside the site). */
export async function recordManualRefund(paymentId: string, amountCents: number, reason?: string) {
  const p = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!p) throw notFound("Payment not found");
  if (p.status !== "SUCCEEDED" && p.status !== "PARTIALLY_REFUNDED") throw badRequest("INVALID_STATUS", "Only successful payments can be refunded");
  const refundable = p.amountCents - p.refundedCents;
  if (amountCents <= 0 || amountCents > refundable) throw badRequest("INVALID_AMOUNT", `You can refund up to ${(refundable / 100).toFixed(2)}`);
  if (p.provider !== "IN_PERSON") throw badRequest("ONLINE_PAYMENT", "Online card refunds will be available once Stripe is connected");
  const refund = await prisma.$transaction(async (tx) => {
    const refund = await tx.refund.create({ data: { paymentId: p.id, amountCents, status: "SUCCEEDED", reason, initiatedBy: "admin" } });
    const refunded = p.refundedCents + amountCents;
    await tx.payment.update({ where: { id: p.id }, data: { refundedCents: refunded, status: refunded >= p.amountCents ? "REFUNDED" : "PARTIALLY_REFUNDED" } });
    return refund;
  });
  const { notifyRefund } = await import("./notifications.js");
  notifyRefund(refund.id).catch((err) => logger.error({ err }, "refund email failed"));
  return refund;
}

/** Online checkout could not start (Stripe unreachable): fall back to a manual deposit request. */
export async function fallbackToManualDeposit(appointmentId: string, manageToken: string) {
  const a = await prisma.appointment.update({ where: { id: appointmentId }, data: { status: "REQUESTED", holdExpiresAt: null } });
  notifyBookingCreated(a.id, manageToken).catch((err) => logger.error({ err }, "booking email failed"));
  return a;
}
