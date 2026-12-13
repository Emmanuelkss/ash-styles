import { Router } from "express";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { notFound } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import { body, query } from "../../middleware/validate.js";
import { serializeAppointment } from "../serializers.js";

export const customersRouter = Router();

customersRouter.get("/", async (req, res) => {
  const q = query(req, z.object({ search: z.string().trim().max(100).optional(), page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(200).default(25) }));
  const where: Prisma.CustomerWhereInput = q.search
    ? {
        OR: [
          { fullName: { contains: q.search, mode: "insensitive" } },
          { email: { contains: q.search, mode: "insensitive" } },
          { phone: { contains: q.search } },
        ],
      }
    : {};
  const [total, rows] = await Promise.all([
    prisma.customer.count({ where }),
    prisma.customer.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
      include: {
        user: { select: { id: true } },
        appointments: { select: { startAt: true, status: true }, orderBy: { startAt: "desc" } },
        payments: { where: { status: { in: ["SUCCEEDED", "PARTIALLY_REFUNDED", "REFUNDED"] } }, select: { amountCents: true, refundedCents: true } },
      },
    }),
  ]);
  res.json({
    total,
    page: q.page,
    pageSize: q.pageSize,
    items: rows.map((c) => ({
      id: c.id,
      fullName: c.fullName,
      email: c.email,
      phone: c.phone,
      hasAccount: Boolean(c.user),
      createdAt: c.createdAt,
      appointmentsCount: c.appointments.filter((a) => a.status !== "EXPIRED").length,
      lastVisit: c.appointments.find((a) => a.status === "COMPLETED")?.startAt ?? null,
      totalPaidCents: c.payments.reduce((x, p) => x + p.amountCents - p.refundedCents, 0),
      loyaltyStamps: c.loyaltyStamps,
      loyaltyRewards: c.loyaltyRewards,
    })),
  });
});

customersRouter.get("/:id", async (req, res) => {
  const c = await prisma.customer.findUnique({
    where: { id: String(req.params.id) },
    include: {
      user: { select: { id: true, createdAt: true, emailVerifiedAt: true } },
      appointments: {
        where: { status: { not: "EXPIRED" } },
        orderBy: { startAt: "desc" },
        include: { customer: true, options: true, service: { select: { slug: true, imageUrl: true } }, payments: { include: { receipt: true, refunds: true } }, review: true },
      },
    },
  });
  if (!c) throw notFound("Customer not found");
  const appointments = c.appointments.map((a) => serializeAppointment(a, { admin: true }));
  res.json({
    id: c.id,
    fullName: c.fullName,
    email: c.email,
    phone: c.phone,
    locale: c.locale,
    marketingOptIn: c.marketingOptIn,
    adminNotes: c.adminNotes,
    loyaltyStamps: c.loyaltyStamps,
    loyaltyRewards: c.loyaltyRewards,
    createdAt: c.createdAt,
    account: c.user ? { createdAt: c.user.createdAt, verified: Boolean(c.user.emailVerifiedAt) } : null,
    appointments,
    payments: appointments.flatMap((a) => a.payments.map((p) => ({ ...p, reference: a.reference, serviceNameFr: a.serviceNameFr }))),
  });
});

customersRouter.patch("/:id", async (req, res) => {
  const data = body(
    req,
    z.object({
      adminNotes: z.string().trim().max(2000).nullable().optional(),
      loyaltyStamps: z.number().int().min(0).max(100).optional(),
      loyaltyRewards: z.number().int().min(0).max(100).optional(),
      fullName: z.string().trim().min(2).max(120).optional(),
      phone: z.string().trim().min(7).max(30).optional(),
    }),
  );
  await prisma.customer.update({ where: { id: String(req.params.id) }, data });
  res.json({ ok: true });
});
