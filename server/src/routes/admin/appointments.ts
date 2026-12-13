import { Router } from "express";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { notFound } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import { body, query } from "../../middleware/validate.js";
import {
  cancelAppointment,
  completeAppointment,
  confirmAppointment,
  createBooking,
  findByReference,
  markNoShow,
  recordInPersonPayment,
  rescheduleAppointment,
} from "../../services/booking.js";
import { emailSchema, phoneSchema } from "../auth.js";
import { serializeAppointment } from "../serializers.js";

export const appointmentsRouter = Router();

const STATUSES = ["REQUESTED", "PENDING_PAYMENT", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW", "EXPIRED"] as const;

appointmentsRouter.get("/", async (req, res) => {
  const q = query(
    req,
    z.object({
      search: z.string().trim().max(100).optional(),
      status: z.enum(STATUSES).optional(),
      from: z.coerce.date().optional(),
      to: z.coerce.date().optional(),
      page: z.coerce.number().int().min(1).default(1),
      pageSize: z.coerce.number().int().min(1).max(500).default(25),
      sort: z.enum(["asc", "desc"]).default("desc"),
    }),
  );
  const where: Prisma.AppointmentWhereInput = {
    ...(q.status ? { status: q.status } : { status: { not: "EXPIRED" } }),
    ...(q.from || q.to ? { startAt: { ...(q.from ? { gte: q.from } : {}), ...(q.to ? { lt: q.to } : {}) } } : {}),
    ...(q.search
      ? {
          OR: [
            { reference: { contains: q.search, mode: "insensitive" } },
            { serviceNameFr: { contains: q.search, mode: "insensitive" } },
            { serviceNameEn: { contains: q.search, mode: "insensitive" } },
            { customer: { fullName: { contains: q.search, mode: "insensitive" } } },
            { customer: { email: { contains: q.search, mode: "insensitive" } } },
            { customer: { phone: { contains: q.search } } },
          ],
        }
      : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.appointment.count({ where }),
    prisma.appointment.findMany({
      where,
      orderBy: { startAt: q.sort },
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
      include: { customer: true, options: true, service: { select: { slug: true, imageUrl: true } }, payments: { include: { receipt: true, refunds: true } }, review: true },
    }),
  ]);
  res.json({ total, page: q.page, pageSize: q.pageSize, items: rows.map((a) => serializeAppointment(a, { admin: true })) });
});

appointmentsRouter.get("/:reference", async (req, res) => {
  const a = await findByReference(String(req.params.reference));
  if (!a) throw notFound("Appointment not found");
  const history = await prisma.appointment.count({ where: { customerId: a.customerId, status: "COMPLETED" } });
  res.json({ ...serializeAppointment(a, { admin: true }), customerCompletedVisits: history, loyaltyStamps: a.customer.loyaltyStamps, loyaltyRewards: a.customer.loyaltyRewards });
});

/** Owner books for a client (e.g. a DM request). Skips notice / hours rules, still prevents overlaps. */
appointmentsRouter.post("/", async (req, res) => {
  const data = body(
    req,
    z.object({
      serviceId: z.string().max(40),
      optionIds: z.array(z.string().max(40)).max(30).default([]),
      startAt: z.coerce.date(),
      notes: z.string().trim().max(1000).optional().nullable(),
      status: z.enum(["REQUESTED", "CONFIRMED"]).default("REQUESTED"),
      promoCode: z.string().trim().max(40).optional().nullable(),
      customer: z.object({ fullName: z.string().trim().min(2).max(120), email: emailSchema, phone: phoneSchema, locale: z.enum(["fr", "en"]).default("fr") }),
    }),
  );
  const { appointment } = await createBooking(data, { admin: true, status: data.status });
  res.status(201).json({ reference: appointment.reference });
});

const idOf = async (reference: string) => {
  const a = await prisma.appointment.findUnique({ where: { reference }, select: { id: true } });
  if (!a) throw notFound("Appointment not found");
  return a.id;
};

appointmentsRouter.post("/:reference/confirm", async (req, res) => {
  await confirmAppointment(await idOf(String(req.params.reference)));
  res.json({ ok: true });
});

appointmentsRouter.post("/:reference/cancel", async (req, res) => {
  const { reason } = body(req, z.object({ reason: z.string().trim().max(500).optional() }));
  res.json(await cancelAppointment(await idOf(String(req.params.reference)), "admin", reason));
});

appointmentsRouter.post("/:reference/complete", async (req, res) => {
  const { lateTierMinutes } = body(req, z.object({ lateTierMinutes: z.number().int().positive().nullable().optional() }));
  await completeAppointment(await idOf(String(req.params.reference)), lateTierMinutes);
  res.json({ ok: true });
});

appointmentsRouter.post("/:reference/no-show", async (req, res) => {
  await markNoShow(await idOf(String(req.params.reference)));
  res.json({ ok: true });
});

appointmentsRouter.post("/:reference/reschedule", async (req, res) => {
  const { startAt } = body(req, z.object({ startAt: z.coerce.date() }));
  await rescheduleAppointment(await idOf(String(req.params.reference)), startAt, "admin");
  res.json({ ok: true });
});

appointmentsRouter.post("/:reference/payments", async (req, res) => {
  const data = body(
    req,
    z.object({ amountCents: z.number().int().positive().max(10_000_000), kind: z.enum(["DEPOSIT", "FULL", "BALANCE", "LATE_FEE"]), method: z.string().trim().min(2).max(60) }),
  );
  const receipt = await recordInPersonPayment(await idOf(String(req.params.reference)), data);
  res.status(201).json({ receiptNumber: receipt.number });
});

appointmentsRouter.patch("/:reference/notes", async (req, res) => {
  const { notes } = body(req, z.object({ notes: z.string().trim().max(1000).nullable() }));
  await prisma.appointment.update({ where: { id: await idOf(String(req.params.reference)) }, data: { notes } });
  res.json({ ok: true });
});
