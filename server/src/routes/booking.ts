import { Router } from "express";
import { z } from "zod";
import { badRequest, forbidden, notFound } from "../lib/errors.js";
import { logger } from "../lib/logger.js";
import { prisma } from "../lib/prisma.js";
import { DATE_RE } from "../lib/time.js";
import { bookingLimiter, formLimiter } from "../middleware/security.js";
import { body, query } from "../middleware/validate.js";
import { availabilityForMonth, slotsForDate } from "../services/availability.js";
import { env } from "../config/env.js";
import { canAccess, cancelAppointment, createBooking, fallbackToManualDeposit, findByReference, hoursUntil, rescheduleAppointment } from "../services/booking.js";
import { reconcileCheckouts, createCheckout } from "../services/stripe.js";
import { paidCents as paidOf } from "../services/notifications.js";
import { buildQuote } from "../services/pricing.js";
import { receiptPdfByNumber } from "../services/receipts.js";
import { getSettings } from "../services/settings.js";
import { emailSchema, phoneSchema } from "./auth.js";
import { serializeAppointment } from "./serializers.js";

export const bookingRouter = Router();

const optionIds = z
  .union([z.array(z.string().max(40)), z.string().max(2000)])
  .optional()
  .transform((v) => (Array.isArray(v) ? v : v ? v.split(",").filter(Boolean) : []))
  .refine((v) => v.length <= 30, "Too many options");

const quoteSchema = z.object({
  serviceId: z.string().min(1).max(40),
  optionIds,
  promoCode: z.string().trim().max(40).optional().nullable(),
  useLoyaltyReward: z.boolean().optional(),
  payInFull: z.boolean().optional(),
});

async function loyaltyFor(userId?: string) {
  if (!userId) return 0;
  const c = await prisma.customer.findUnique({ where: { userId } });
  return c?.loyaltyRewards ?? 0;
}

bookingRouter.post("/quote", bookingLimiter, async (req, res) => {
  const data = body(req, quoteSchema);
  const settings = await getSettings();
  res.json(await buildQuote(data, settings, { loyaltyRewardsAvailable: await loyaltyFor(req.user?.id) }));
});

async function durationFor(serviceId: string, ids: string[], excludeAppointmentId?: string) {
  const settings = await getSettings();
  if (excludeAppointmentId) {
    // Rescheduling: keep the appointment's own duration.
    const a = await prisma.appointment.findUnique({ where: { id: excludeAppointmentId }, select: { startAt: true, endAt: true } });
    if (a) return { duration: Math.round((a.endAt.getTime() - a.startAt.getTime()) / 60_000), settings };
  }
  const q = await buildQuote({ serviceId, optionIds: ids }, settings).catch(async (e) => {
    // Missing required options should not block browsing the calendar.
    if (e?.code === "OPTION_REQUIRED") return buildQuote({ serviceId, optionIds: [] }, { ...settings }).catch(() => null);
    throw e;
  });
  if (!q) throw badRequest("INVALID_SERVICE", "Choose the service options first");
  return { duration: q.durationMinutes, settings };
}

bookingRouter.get("/availability/month", async (req, res) => {
  const q = query(req, z.object({ serviceId: z.string().max(40), optionIds, month: z.string().regex(/^\d{4}-\d{2}$/), exclude: z.string().max(40).optional() }));
  const { duration, settings } = await durationFor(q.serviceId, q.optionIds, q.exclude);
  res.json({ durationMinutes: duration, timezone: settings.timezone, days: await availabilityForMonth(q.month, duration, settings, q.exclude) });
});

bookingRouter.get("/availability/day", async (req, res) => {
  const q = query(req, z.object({ serviceId: z.string().max(40), optionIds, date: z.string().regex(DATE_RE), exclude: z.string().max(40).optional() }));
  const { duration, settings } = await durationFor(q.serviceId, q.optionIds, q.exclude);
  const slots = await slotsForDate(q.date, duration, settings, { excludeAppointmentId: q.exclude });
  res.json({ durationMinutes: duration, timezone: settings.timezone, slots: slots.map((s) => s.toISOString()) });
});

bookingRouter.post("/bookings", bookingLimiter, async (req, res) => {
  const data = body(
    req,
    quoteSchema.extend({
      startAt: z.coerce.date(),
      notes: z.string().trim().max(1000).optional().nullable(),
      customer: z.object({
        fullName: z.string().trim().min(2).max(120),
        email: emailSchema,
        phone: phoneSchema,
        locale: z.enum(["fr", "en"]).default("fr"),
        marketingOptIn: z.boolean().optional(),
      }),
      acceptPolicies: z.literal(true, { errorMap: () => ({ message: "Please accept the policies" }) }),
    }),
  );
  const online = env.stripeEnabled;
  const { appointment, manageToken, quote } = await createBooking(data, { userId: req.user?.id, online });
  if (appointment.status === "PENDING_PAYMENT") {
    try {
      const checkout = await createCheckout(appointment.id, quote.payInFull ? "FULL" : "DEPOSIT", { returnToken: manageToken });
      return res.status(201).json({ reference: appointment.reference, status: appointment.status, manageToken, checkoutUrl: checkout.url });
    } catch (err) {
      logger.error({ err }, "checkout could not start, falling back to manual deposit");
      const a = await fallbackToManualDeposit(appointment.id, manageToken);
      return res.status(201).json({ reference: a.reference, status: a.status, manageToken, checkoutError: true });
    }
  }
  res.status(201).json({ reference: appointment.reference, status: appointment.status, manageToken });
});

const accessSchema = z.object({ token: z.string().max(200).optional() });

async function loadAccessible(reference: string, token: string | undefined, req: Express.Request) {
  const a = await findByReference(reference);
  if (!a) throw notFound("Booking not found");
  if (!canAccess(a, { token, userId: req.user?.id, isAdmin: req.user?.role === "ADMIN" })) throw forbidden("You don't have access to this booking");
  return a;
}

bookingRouter.get("/bookings/:reference", async (req, res) => {
  const { token } = query(req, accessSchema);
  let a = await loadAccessible(String(req.params.reference), token, req);
  // Customer back from Stripe: confirm from Stripe directly if the webhook hasn't arrived yet.
  if (env.stripeEnabled && a.payments.some((p) => p.provider === "STRIPE" && p.status === "PENDING")) {
    await reconcileCheckouts(a.id);
    a = await loadAccessible(String(req.params.reference), token, req);
  }
  const s = await getSettings();
  const hours = hoursUntil(a);
  const active = ["REQUESTED", "PENDING_PAYMENT", "CONFIRMED"].includes(a.status);
  res.json({
    ...serializeAppointment(a),
    canCancel: active && hours > 0,
    cancelIsLate: hours < s.cancellationHours,
    canReschedule: active && s.allowSelfReschedule && hours >= s.cancellationHours,
    canReview: a.status === "COMPLETED" && !a.review,
    holdExpiresAt: a.status === "PENDING_PAYMENT" ? a.holdExpiresAt : null,
    canPayDeposit: env.stripeEnabled && a.status === "PENDING_PAYMENT" && (!a.holdExpiresAt || a.holdExpiresAt.getTime() > Date.now() + 60_000),
    canPayBalance: env.stripeEnabled && s.allowOnlineBalance && ["CONFIRMED", "COMPLETED"].includes(a.status) && a.totalCents + a.lateFeeCents - paidOf(a) >= 50,
  });
});

bookingRouter.post("/bookings/:reference/cancel", bookingLimiter, async (req, res) => {
  const { token, reason } = body(req, accessSchema.extend({ reason: z.string().trim().max(500).optional() }));
  const a = await loadAccessible(String(req.params.reference), token, req);
  res.json(await cancelAppointment(a.id, "customer", reason));
});

bookingRouter.post("/bookings/:reference/reschedule", bookingLimiter, async (req, res) => {
  const { token, startAt } = body(req, accessSchema.extend({ startAt: z.coerce.date() }));
  const a = await loadAccessible(String(req.params.reference), token, req);
  await rescheduleAppointment(a.id, startAt, "customer");
  res.json({ ok: true });
});

/** Starts (or restarts) an online payment: the deposit of a pending booking, or the balance later. */
bookingRouter.post("/bookings/:reference/checkout", bookingLimiter, async (req, res) => {
  const { token, kind } = body(req, accessSchema.extend({ kind: z.enum(["DEPOSIT", "FULL", "BALANCE"]).default("DEPOSIT") }));
  const a = await loadAccessible(String(req.params.reference), token, req);
  const checkout = await createCheckout(a.id, kind, { returnToken: token, returnTo: kind === "BALANCE" ? "manage" : "confirmed" });
  res.json({ checkoutUrl: checkout.url });
});

bookingRouter.post("/bookings/:reference/review", formLimiter, async (req, res) => {
  const data = body(req, accessSchema.extend({ rating: z.number().int().min(1).max(5), comment: z.string().trim().min(5).max(1500), authorName: z.string().trim().min(2).max(60) }));
  const a = await loadAccessible(String(req.params.reference), data.token, req);
  if (a.status !== "COMPLETED") throw badRequest("NOT_COMPLETED", "You can leave a review after your appointment");
  if (a.review) throw badRequest("ALREADY_REVIEWED", "You already left a review for this appointment");
  await prisma.review.create({ data: { appointmentId: a.id, customerId: a.customerId, authorName: data.authorName, rating: data.rating, comment: data.comment } });
  res.status(201).json({ ok: true });
});

bookingRouter.get("/receipts/:number", async (req, res) => {
  const { token } = query(req, accessSchema);
  const found = await receiptPdfByNumber(String(req.params.number).replace(/\.pdf$/, ""));
  if (!found) throw notFound("Receipt not found");
  const a = await prisma.appointment.findUniqueOrThrow({ where: { id: found.receipt.payment.appointmentId }, include: { customer: true } });
  if (!canAccess(a, { token, userId: req.user?.id, isAdmin: req.user?.role === "ADMIN" })) throw forbidden("You don't have access to this receipt");
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `inline; filename="${found.receipt.number}.pdf"`);
  res.setHeader("Cache-Control", "private, no-store");
  res.send(found.pdf);
});
