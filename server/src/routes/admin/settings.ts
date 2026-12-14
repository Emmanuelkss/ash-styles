import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { body } from "../../middleware/validate.js";
import { getSettings, invalidateSettings } from "../../services/settings.js";

export const settingsRouter = Router();
const opt = (max: number) => z.string().trim().max(max).nullable().optional().transform((v) => (v ? v : null));
const url = z
  .string()
  .trim()
  .max(300)
  .refine((v) => v === "" || /^https:\/\//.test(v), "Must start with https://")
  .nullable()
  .optional()
  .transform((v) => (v ? v : null));

const schema = z.object({
  businessName: z.string().trim().min(1).max(80),
  tagline: z.string().trim().max(120),
  logoUrl: opt(500),
  email: z.string().trim().email().max(200).nullable().optional().or(z.literal("")).transform((v) => v || null),
  phone: opt(40),
  addressLine: opt(200),
  city: opt(80),
  province: opt(80),
  postalCode: opt(20),
  country: z.string().trim().length(2),
  instagramUrl: url,
  tiktokUrl: url,
  facebookUrl: url,
  aboutFr: opt(5000),
  aboutEn: opt(5000),
  timezone: z.string().trim().max(60).refine((tz) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: tz });
      return true;
    } catch {
      return false;
    }
  }, "Unknown time zone"),
  currency: z.string().trim().toLowerCase().length(3),
  slotIntervalMinutes: z.number().int().min(5).max(240),
  minNoticeHours: z.number().int().min(0).max(24 * 30),
  maxAdvanceDays: z.number().int().min(1).max(365),
  bufferMinutes: z.number().int().min(0).max(240),
  holdMinutes: z.number().int().min(30).max(24 * 60),
  allowSelfReschedule: z.boolean(),
  depositType: z.enum(["PERCENT", "FIXED"]),
  depositValue: z.number().int().min(0).max(10_000_000),
  depositRefundable: z.boolean(),
  allowPayInFull: z.boolean(),
  allowOnlineBalance: z.boolean(),
  cancellationHours: z.number().int().min(0).max(24 * 14),
  refundOnTimelyCancel: z.boolean(),
  lateFeeTiers: z.array(z.object({ minutes: z.number().int().min(1).max(600), feeCents: z.number().int().min(0).max(100_000) })).max(6),
  policyFr: opt(3000),
  policyEn: opt(3000),
  taxesEnabled: z.boolean(),
  gstRatePercent: z.number().min(0).max(30),
  qstRatePercent: z.number().min(0).max(30),
  gstNumber: opt(40),
  qstNumber: opt(40),
  loyaltyEnabled: z.boolean(),
  loyaltyStampsRequired: z.number().int().min(1).max(50),
  loyaltyRewardPercent: z.number().int().min(1).max(100),
  emailBookingConfirmation: z.boolean(),
  emailReminders: z.boolean(),
  reminderHoursBefore: z.number().int().min(1).max(24 * 7),
  // One or more addresses, separated by commas.
  adminNotifyEmail: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === "" || v.split(",").every((e) => z.string().trim().email().safeParse(e).success), "Adresse courriel invalide")
    .transform((v) => v.split(",").map((e) => e.trim()).filter(Boolean).join(", ") || null)
    .nullable()
    .optional(),
});

settingsRouter.get("/", async (_req, res) => {
  res.json(await getSettings());
});

settingsRouter.put("/", async (req, res) => {
  const data = body(req, schema);
  if (data.depositType === "PERCENT" && data.depositValue > 100) data.depositValue = 100;
  const updated = await prisma.businessSettings.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } });
  invalidateSettings();
  res.json(updated);
});
