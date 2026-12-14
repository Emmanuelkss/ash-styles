import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { badRequest } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import { body, query } from "../../middleware/validate.js";
import { recordManualRefund } from "../../services/booking.js";
import { refundStripePayment } from "../../services/stripe.js";
import { deleteImage, saveImage } from "../../services/storage.js";
import { TIME_RE } from "../../lib/time.js";
import { env } from "../../config/env.js";
import { sendEmail } from "../../services/email.js";

export const contentRouter = Router();
const text = (max: number) => z.string().trim().max(max);

// ---------- Uploads ----------
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 12 * 1024 * 1024, files: 1 } });

contentRouter.post("/uploads", upload.single("file"), async (req, res) => {
  if (!req.file) throw badRequest("NO_FILE", "Choose an image to upload");
  const { folder } = query(req, z.object({ folder: z.enum(["services", "gallery", "brand"]).default("gallery") }));
  res.status(201).json({ url: await saveImage(req.file.buffer, folder) });
});

// ---------- Gallery ----------
const gallerySchema = z.object({
  url: z.string().trim().max(500),
  altFr: text(200).default(""),
  altEn: text(200).default(""),
  captionFr: text(300).nullable().optional(),
  captionEn: text(300).nullable().optional(),
  categoryId: z.string().max(40).nullable().optional(),
  featured: z.boolean().default(false),
});

contentRouter.get("/gallery", async (_req, res) => {
  res.json(await prisma.galleryImage.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }], include: { category: { select: { nameFr: true } } } }));
});

contentRouter.post("/gallery", async (req, res) => {
  const data = body(req, gallerySchema);
  const min = await prisma.galleryImage.aggregate({ _min: { sortOrder: true } });
  res.status(201).json(await prisma.galleryImage.create({ data: { ...data, sortOrder: (min._min.sortOrder ?? 0) - 1 } }));
});

contentRouter.put("/gallery/:id", async (req, res) => {
  res.json(await prisma.galleryImage.update({ where: { id: String(req.params.id) }, data: body(req, gallerySchema) }));
});

contentRouter.delete("/gallery/:id", async (req, res) => {
  const img = await prisma.galleryImage.delete({ where: { id: String(req.params.id) } });
  await deleteImage(img.url);
  res.json({ ok: true });
});

contentRouter.post("/gallery/reorder", async (req, res) => {
  const { ids } = body(req, z.object({ ids: z.array(z.string().max(40)).min(1).max(1000) }));
  await prisma.$transaction(ids.map((id, i) => prisma.galleryImage.update({ where: { id }, data: { sortOrder: i } })));
  res.json({ ok: true });
});

// ---------- Payments ----------
contentRouter.get("/payments", async (req, res) => {
  const q = query(
    req,
    z.object({
      status: z.enum(["PENDING", "SUCCEEDED", "FAILED", "CANCELLED", "REFUNDED", "PARTIALLY_REFUNDED"]).optional(),
      search: z.string().trim().max(100).optional(),
      page: z.coerce.number().int().min(1).default(1),
      pageSize: z.coerce.number().int().min(1).max(200).default(25),
    }),
  );
  const where = {
    ...(q.status ? { status: q.status } : {}),
    ...(q.search
      ? {
          OR: [
            { customer: { fullName: { contains: q.search, mode: "insensitive" as const } } },
            { customer: { email: { contains: q.search, mode: "insensitive" as const } } },
            { appointment: { reference: { contains: q.search, mode: "insensitive" as const } } },
            { receipt: { number: { contains: q.search, mode: "insensitive" as const } } },
          ],
        }
      : {}),
  };
  const PAID = ["SUCCEEDED", "PARTIALLY_REFUNDED", "REFUNDED"] as const;
  const [total, rows, sums, deposits, keptDeposits, open] = await Promise.all([
    prisma.payment.count({ where }),
    prisma.payment.findMany({
      where,
      orderBy: [{ paidAt: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }],
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
      include: {
        customer: { select: { id: true, fullName: true, email: true } },
        appointment: { select: { reference: true, serviceNameFr: true, startAt: true, totalCents: true, lateFeeCents: true, payments: { select: { amountCents: true, refundedCents: true, status: true } } } },
        receipt: { select: { number: true } },
        refunds: true,
      },
    }),
    prisma.payment.aggregate({ where: { status: { in: [...PAID] } }, _sum: { amountCents: true, refundedCents: true } }),
    prisma.payment.aggregate({ where: { kind: "DEPOSIT", status: { in: [...PAID] } }, _sum: { amountCents: true, refundedCents: true } }),
    // Deposits kept on cancelled / no-show appointments (non-refundable policy)
    prisma.payment.aggregate({ where: { kind: "DEPOSIT", status: { in: [...PAID] }, appointment: { status: { in: ["CANCELLED", "NO_SHOW"] } } }, _sum: { amountCents: true, refundedCents: true } }),
    prisma.appointment.findMany({
      where: { status: { in: ["REQUESTED", "CONFIRMED", "COMPLETED"] } },
      select: { totalCents: true, lateFeeCents: true, payments: { where: { status: { in: [...PAID] } }, select: { amountCents: true, refundedCents: true } } },
    }),
  ]);
  const net = (a: { _sum: { amountCents: number | null; refundedCents: number | null } }) => (a._sum.amountCents ?? 0) - (a._sum.refundedCents ?? 0);
  const outstandingCents = open.reduce((s, a) => s + Math.max(0, a.totalCents + a.lateFeeCents - a.payments.reduce((x, p) => x + p.amountCents - p.refundedCents, 0)), 0);
  res.json({
    total,
    page: q.page,
    pageSize: q.pageSize,
    summary: {
      collectedCents: sums._sum.amountCents ?? 0,
      refundedCents: sums._sum.refundedCents ?? 0,
      depositsCents: net(deposits),
      depositsKeptCents: net(keptDeposits),
      outstandingCents,
    },
    items: rows.map((p) => {
      const paid = p.appointment.payments.filter((x) => ["SUCCEEDED", "PARTIALLY_REFUNDED", "REFUNDED"].includes(x.status)).reduce((s, x) => s + x.amountCents - x.refundedCents, 0);
      return {
        id: p.id,
        kind: p.kind,
        provider: p.provider,
        status: p.status,
        amountCents: p.amountCents,
        refundedCents: p.refundedCents,
        methodDescription: p.methodDescription,
        transactionId: p.stripePaymentIntentId,
        paidAt: p.paidAt,
        createdAt: p.createdAt,
        receiptNumber: p.receipt?.number ?? null,
        customer: p.customer,
        reference: p.appointment.reference,
        serviceName: p.appointment.serviceNameFr,
        appointmentAt: p.appointment.startAt,
        balanceCents: Math.max(0, p.appointment.totalCents + p.appointment.lateFeeCents - paid),
        refunds: p.refunds,
      };
    }),
  });
});

contentRouter.post("/payments/:id/refund", async (req, res) => {
  const data = body(req, z.object({ amountCents: z.number().int().positive(), reason: text(300).optional() }));
  const p = await prisma.payment.findUnique({ where: { id: String(req.params.id) }, select: { provider: true } });
  if (!p) throw badRequest("NOT_FOUND", "Payment not found");
  // Card payments are refunded through Stripe; in-person ones are recorded as returned by hand.
  const refund = p.provider === "STRIPE" ? await refundStripePayment(String(req.params.id), data.amountCents, data.reason) : await recordManualRefund(String(req.params.id), data.amountCents, data.reason);
  res.status(201).json(refund);
});

// ---------- Promotions ----------
const promoSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9_-]{3,30}$/, "3–30 letters, numbers, - or _")
      .nullable()
      .optional(),
    titleFr: text(120).min(1),
    titleEn: text(120).min(1),
    descriptionFr: text(500).nullable().optional(),
    descriptionEn: text(500).nullable().optional(),
    discountType: z.enum(["PERCENT", "FIXED"]),
    discountValue: z.number().int().min(0).max(10_000_000),
    minSubtotalCents: z.number().int().min(0).default(0),
    startsAt: z.coerce.date().nullable().optional(),
    endsAt: z.coerce.date().nullable().optional(),
    maxRedemptions: z.number().int().positive().nullable().optional(),
    showBanner: z.boolean().default(false),
    active: z.boolean().default(true),
  })
  .refine((p) => p.discountType !== "PERCENT" || p.discountValue <= 100, { message: "Percent must be 0–100", path: ["discountValue"] })
  .refine((p) => !p.startsAt || !p.endsAt || p.startsAt < p.endsAt, { message: "End must be after start", path: ["endsAt"] });

contentRouter.get("/promotions", async (_req, res) => {
  res.json(await prisma.promotion.findMany({ orderBy: { createdAt: "desc" } }));
});
contentRouter.post("/promotions", async (req, res) => {
  const d = body(req, promoSchema);
  res.status(201).json(await prisma.promotion.create({ data: { ...d, code: d.code || null } }));
});
contentRouter.put("/promotions/:id", async (req, res) => {
  const d = body(req, promoSchema);
  res.json(await prisma.promotion.update({ where: { id: String(req.params.id) }, data: { ...d, code: d.code || null } }));
});
contentRouter.delete("/promotions/:id", async (req, res) => {
  const id = String(req.params.id);
  const used = await prisma.appointment.count({ where: { promotionId: id } });
  if (used) await prisma.promotion.update({ where: { id }, data: { active: false, showBanner: false } });
  else await prisma.promotion.delete({ where: { id } });
  res.json({ ok: true, archived: used > 0 });
});

// ---------- Reviews ----------
contentRouter.get("/reviews", async (_req, res) => {
  res.json(await prisma.review.findMany({ orderBy: [{ approved: "asc" }, { createdAt: "desc" }], include: { appointment: { select: { reference: true, serviceNameFr: true } } } }));
});
contentRouter.post("/reviews", async (req, res) => {
  const d = body(req, z.object({ authorName: text(60).min(2), rating: z.number().int().min(1).max(5), comment: text(1500).min(3), featured: z.boolean().default(false) }));
  res.status(201).json(await prisma.review.create({ data: { ...d, approved: true } }));
});
contentRouter.patch("/reviews/:id", async (req, res) => {
  const d = body(req, z.object({ approved: z.boolean().optional(), featured: z.boolean().optional() }));
  res.json(await prisma.review.update({ where: { id: String(req.params.id) }, data: d }));
});
contentRouter.delete("/reviews/:id", async (req, res) => {
  await prisma.review.delete({ where: { id: String(req.params.id) } });
  res.json({ ok: true });
});

// ---------- Availability ----------
contentRouter.get("/availability", async (_req, res) => {
  const [hours, blocked] = await Promise.all([
    prisma.businessHours.findMany({ orderBy: { dayOfWeek: "asc" } }),
    prisma.blockedTime.findMany({ where: { endAt: { gte: new Date() } }, orderBy: { startAt: "asc" } }),
  ]);
  res.json({ hours, blocked });
});

contentRouter.put("/availability/hours", async (req, res) => {
  const { days } = body(
    req,
    z.object({
      days: z
        .array(z.object({ dayOfWeek: z.number().int().min(0).max(6), isOpen: z.boolean(), openTime: z.string().regex(TIME_RE), closeTime: z.string().regex(TIME_RE) }))
        .length(7),
    }),
  );
  for (const d of days) if (d.isOpen && d.openTime >= d.closeTime) throw badRequest("INVALID_HOURS", "Closing time must be after opening time");
  await prisma.$transaction(days.map((d) => prisma.businessHours.upsert({ where: { dayOfWeek: d.dayOfWeek }, update: d, create: d })));
  res.json({ ok: true });
});

contentRouter.post("/availability/blocked", async (req, res) => {
  const d = body(req, z.object({ startAt: z.coerce.date(), endAt: z.coerce.date(), reason: text(200).nullable().optional() }));
  if (d.endAt <= d.startAt) throw badRequest("INVALID_RANGE", "End must be after start");
  res.status(201).json(await prisma.blockedTime.create({ data: d }));
});

contentRouter.delete("/availability/blocked/:id", async (req, res) => {
  await prisma.blockedTime.delete({ where: { id: String(req.params.id) } });
  res.json({ ok: true });
});

// ---------- Newsletter ----------
contentRouter.get("/newsletter", async (req, res) => {
  const { format } = query(req, z.object({ format: z.enum(["json", "csv"]).default("json") }));
  const subs = await prisma.newsletterSubscriber.findMany({ orderBy: { createdAt: "desc" } });
  if (format === "csv") {
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="newsletter.csv"');
    const safe = (v: string) => `"${v.replace(/"/g, '""').replace(/^[=+\-@]/, "'$&")}"`;
    return res.send(["email,locale,subscribed_at", ...subs.map((s) => [safe(s.email), s.locale, s.createdAt.toISOString()].join(","))].join("\n"));
  }
  res.json(subs.map((s) => ({ id: s.id, email: s.email, locale: s.locale, createdAt: s.createdAt })));
});

contentRouter.delete("/newsletter/:id", async (req, res) => {
  await prisma.newsletterSubscriber.delete({ where: { id: String(req.params.id) } });
  res.json({ ok: true });
});

contentRouter.get("/emails", async (_req, res) => {
  res.json(await prisma.emailLog.findMany({ orderBy: { createdAt: "desc" }, take: 100 }));
});

/** Sends a test email to the signed-in admin and reports the exact result (to check the SMTP setup). */
contentRouter.post("/emails/test", async (req, res) => {
  const to = req.user!.email;
  const ok = await sendEmail({
    to,
    subject: "Test d'envoi — Ash Styles",
    html: "<p>Si vous lisez ceci, l'envoi de courriels fonctionne.</p>",
    text: "Si vous lisez ceci, l'envoi de courriels fonctionne.",
    template: "test",
  });
  const last = await prisma.emailLog.findFirst({ where: { to, template: "test" }, orderBy: { createdAt: "desc" } });
  res.json({ ok, to, status: last?.status ?? (ok ? "sent" : "failed"), error: last?.error ?? null, smtpConfigured: env.smtpEnabled, from: env.EMAIL_FROM });
});
