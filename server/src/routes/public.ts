import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { badRequest } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import { randomToken } from "../lib/tokens.js";
import { body, query } from "../middleware/validate.js";
import { formLimiter } from "../middleware/security.js";
import { sendEmail } from "../services/email.js";
import { brandOf } from "../services/notifications.js";
import { promotionIsUsable } from "../services/pricing.js";
import { getSettings, publicSettings } from "../services/settings.js";
import * as T from "../emails/templates.js";

export const publicRouter = Router();

const serviceInclude = {
  optionGroups: {
    orderBy: { sortOrder: "asc" as const },
    include: { options: { where: { active: true }, orderBy: { sortOrder: "asc" as const } } },
  },
};

publicRouter.get("/settings", async (_req, res) => {
  res.json(await publicSettings());
});

publicRouter.get("/categories", async (_req, res) => {
  const categories = await prisma.serviceCategory.findMany({
    where: { active: true },
    orderBy: { sortOrder: "asc" },
    include: { services: { where: { active: true }, orderBy: { sortOrder: "asc" }, include: serviceInclude } },
  });
  res.json(categories);
});

publicRouter.get("/services", async (req, res) => {
  const { featured } = query(req, z.object({ featured: z.enum(["true", "false"]).optional() }));
  const services = await prisma.service.findMany({
    where: { active: true, category: { active: true }, ...(featured === "true" ? { featured: true } : {}) },
    orderBy: [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }],
    include: { ...serviceInclude, category: { select: { id: true, slug: true, nameFr: true, nameEn: true } } },
  });
  res.json(services);
});

publicRouter.get("/services/:slug", async (req, res) => {
  const service = await prisma.service.findFirst({
    where: { slug: String(req.params.slug), active: true, category: { active: true } },
    include: { ...serviceInclude, category: { select: { id: true, slug: true, nameFr: true, nameEn: true } } },
  });
  if (!service) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Service not found" } });
  res.json(service);
});

publicRouter.get("/gallery", async (req, res) => {
  const { category, featured } = query(req, z.object({ category: z.string().max(80).optional(), featured: z.enum(["true"]).optional() }));
  const images = await prisma.galleryImage.findMany({
    where: { ...(category ? { category: { slug: category } } : {}), ...(featured ? { featured: true } : {}) },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    include: { category: { select: { slug: true, nameFr: true, nameEn: true } } },
  });
  res.json(images);
});

publicRouter.get("/reviews", async (_req, res) => {
  const reviews = await prisma.review.findMany({
    where: { approved: true },
    orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
    take: 30,
    select: { id: true, authorName: true, rating: true, comment: true, createdAt: true, featured: true },
  });
  const agg = await prisma.review.aggregate({ where: { approved: true }, _avg: { rating: true }, _count: true });
  res.json({ reviews, average: agg._avg.rating ?? 0, count: agg._count });
});

publicRouter.get("/promotions", async (_req, res) => {
  const promos = await prisma.promotion.findMany({ where: { active: true, showBanner: true }, orderBy: { createdAt: "desc" } });
  res.json(
    promos.filter((p) => promotionIsUsable(p)).map((p) => ({
      id: p.id,
      code: p.code,
      titleFr: p.titleFr,
      titleEn: p.titleEn,
      descriptionFr: p.descriptionFr,
      descriptionEn: p.descriptionEn,
      discountType: p.discountType,
      discountValue: p.discountValue,
      endsAt: p.endsAt,
    })),
  );
});

publicRouter.post("/newsletter", formLimiter, async (req, res) => {
  const data = body(req, z.object({ email: z.string().trim().toLowerCase().email().max(200), locale: z.enum(["fr", "en"]).default("fr") }));
  const existing = await prisma.newsletterSubscriber.findUnique({ where: { email: data.email } });
  if (!existing) {
    const sub = await prisma.newsletterSubscriber.create({ data: { email: data.email, locale: data.locale, unsubscribeToken: randomToken(18) } });
    const s = await getSettings();
    const r = T.newsletterWelcomeEmail(brandOf(s), data.locale, { unsubscribeUrl: `${env.APP_URL}/newsletter/unsubscribe?token=${sub.unsubscribeToken}` });
    void sendEmail({ to: data.email, ...r, template: "newsletter-welcome" });
  }
  res.json({ ok: true });
});

publicRouter.post("/newsletter/unsubscribe", async (req, res) => {
  const { token } = body(req, z.object({ token: z.string().min(10).max(100) }));
  await prisma.newsletterSubscriber.deleteMany({ where: { unsubscribeToken: token } });
  res.json({ ok: true });
});

publicRouter.post("/contact", formLimiter, async (req, res) => {
  const data = body(
    req,
    z.object({
      name: z.string().trim().min(2).max(120),
      email: z.string().trim().email().max(200),
      phone: z.string().trim().max(40).optional(),
      message: z.string().trim().min(5).max(3000),
      website: z.string().max(0).optional(), // honeypot: must stay empty
    }),
  );
  const s = await getSettings();
  const to = s.adminNotifyEmail || env.adminEmails.join(", ") || s.email;
  if (!to) throw badRequest("CONTACT_UNAVAILABLE", "Contact by email is not configured yet. Please call us.");
  const r = T.contactMessageEmail(brandOf(s), data);
  await sendEmail({ to, ...r, template: "contact", replyTo: data.email });
  res.json({ ok: true });
});
