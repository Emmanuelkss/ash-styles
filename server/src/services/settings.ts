import { env } from "../config/env.js";
import type { BusinessSettings, PrismaClient, Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma.js";

export interface LateFeeTier {
  minutes: number;
  feeCents: number;
}

let cache: { value: BusinessSettings; at: number } | null = null;
const TTL_MS = 10_000;

type Db = PrismaClient | Prisma.TransactionClient;

export async function getSettings(db: Db = prisma): Promise<BusinessSettings> {
  if (db === prisma && cache && Date.now() - cache.at < TTL_MS) return cache.value;
  const value = (await db.businessSettings.findUnique({ where: { id: 1 } })) ?? (await db.businessSettings.create({ data: { id: 1 } }));
  if (db === prisma) cache = { value, at: Date.now() };
  return value;
}

export function invalidateSettings() {
  cache = null;
}

export function lateFeeTiers(s: BusinessSettings): LateFeeTier[] {
  const raw = Array.isArray(s.lateFeeTiers) ? s.lateFeeTiers : [];
  return (raw as unknown[])
    .filter((t): t is LateFeeTier => !!t && typeof t === "object" && "minutes" in t && "feeCents" in t)
    .map((t) => ({ minutes: Number(t.minutes), feeCents: Number(t.feeCents) }))
    .sort((a, b) => a.minutes - b.minutes);
}

/** Settings that anyone may see (no admin-only fields). */
export async function publicSettings() {
  const s = await getSettings();
  const hours = await prisma.businessHours.findMany({ orderBy: { dayOfWeek: "asc" } });
  return {
    businessName: s.businessName,
    tagline: s.tagline,
    logoUrl: s.logoUrl,
    email: s.email,
    phone: s.phone,
    address: { line: s.addressLine, city: s.city, province: s.province, postalCode: s.postalCode, country: s.country },
    social: { instagram: s.instagramUrl, tiktok: s.tiktokUrl, facebook: s.facebookUrl },
    aboutFr: s.aboutFr,
    aboutEn: s.aboutEn,
    timezone: s.timezone,
    currency: s.currency,
    hours: hours.map((h) => ({ dayOfWeek: h.dayOfWeek, isOpen: h.isOpen, openTime: h.openTime, closeTime: h.closeTime })),
    booking: {
      slotIntervalMinutes: s.slotIntervalMinutes,
      minNoticeHours: s.minNoticeHours,
      maxAdvanceDays: s.maxAdvanceDays,
      allowSelfReschedule: s.allowSelfReschedule,
    },
    payments: {
      depositType: s.depositType,
      depositValue: s.depositValue,
      depositRefundable: s.depositRefundable,
      allowPayInFull: s.allowPayInFull,
      allowOnlineBalance: s.allowOnlineBalance,
      onlineEnabled: env.stripeEnabled,
      cancellationHours: s.cancellationHours,
      refundOnTimelyCancel: s.refundOnTimelyCancel,
      lateFeeTiers: lateFeeTiers(s),
      taxesEnabled: s.taxesEnabled,
      gstRatePercent: s.gstRatePercent,
      qstRatePercent: s.qstRatePercent,
    },
    policyFr: s.policyFr,
    policyEn: s.policyEn,
    loyalty: { enabled: s.loyaltyEnabled, stampsRequired: s.loyaltyStampsRequired, rewardPercent: s.loyaltyRewardPercent },
  };
}
