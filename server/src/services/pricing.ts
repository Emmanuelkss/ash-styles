import type { BusinessSettings, Prisma, PrismaClient, Promotion } from "@prisma/client";
import { badRequest, notFound } from "../lib/errors.js";
import { percentOf, rateOf } from "../lib/money.js";
import { prisma } from "../lib/prisma.js";

type Db = PrismaClient | Prisma.TransactionClient;

export interface QuoteInput {
  serviceId: string;
  optionIds: string[];
  promoCode?: string | null;
  useLoyaltyReward?: boolean;
  payInFull?: boolean;
}

export interface QuoteOptionLine {
  optionId: string;
  groupNameFr: string;
  groupNameEn: string;
  nameFr: string;
  nameEn: string;
  priceCents: number;
  durationDeltaMinutes: number;
  replacesBase: boolean;
}

export interface Quote {
  serviceId: string;
  serviceNameFr: string;
  serviceNameEn: string;
  basePriceCents: number;
  options: QuoteOptionLine[];
  durationMinutes: number;
  subtotalCents: number;
  discountCents: number;
  discountLabel: string | null;
  promotionId: string | null;
  loyaltyRewardUsed: boolean;
  gstCents: number;
  qstCents: number;
  taxCents: number;
  totalCents: number;
  depositCents: number;
  payInFull: boolean;
  dueNowCents: number;
  currency: string;
}

export function promotionIsUsable(p: Promotion, now = new Date()): boolean {
  if (!p.active) return false;
  if (p.startsAt && p.startsAt > now) return false;
  if (p.endsAt && p.endsAt < now) return false;
  if (p.maxRedemptions != null && p.redemptions >= p.maxRedemptions) return false;
  return true;
}

export function computeDeposit(totalCents: number, s: Pick<BusinessSettings, "depositType" | "depositValue">): number {
  const raw = s.depositType === "PERCENT" ? percentOf(totalCents, s.depositValue) : s.depositValue;
  return Math.max(0, Math.min(raw, totalCents));
}

/**
 * The single source of truth for prices. The browser only displays what this
 * returns; bookings are always re-quoted on the server.
 */
export async function buildQuote(
  input: QuoteInput,
  settings: BusinessSettings,
  opts: { db?: Db; loyaltyRewardsAvailable?: number } = {},
): Promise<Quote> {
  const db = opts.db ?? prisma;
  const service = await db.service.findFirst({
    where: { id: input.serviceId, active: true, category: { active: true } },
    include: { optionGroups: { include: { options: { where: { active: true } } }, orderBy: { sortOrder: "asc" } } },
  });
  if (!service) throw notFound("Service not found");

  const optionIds = [...new Set(input.optionIds)];
  const allOptions = service.optionGroups.flatMap((g) => g.options.map((o) => ({ o, g })));
  const chosen = optionIds.map((id) => {
    const found = allOptions.find((x) => x.o.id === id);
    if (!found) throw badRequest("INVALID_OPTION", "One of the selected options is not available");
    return found;
  });

  for (const group of service.optionGroups) {
    if (group.options.length === 0) continue;
    const count = chosen.filter((c) => c.g.id === group.id).length;
    if (group.kind !== "ADDON" && count > 1) throw badRequest("INVALID_OPTION", `Choose only one option for "${group.nameEn}"`);
    if (group.required && count === 0) throw badRequest("OPTION_REQUIRED", `Please choose an option for "${group.nameEn}"`);
  }

  let base = service.basePriceCents;
  let extras = 0;
  let duration = service.durationMinutes;
  const lines: QuoteOptionLine[] = [];
  for (const { o, g } of chosen) {
    const replacesBase = g.kind === "VARIATION" && o.priceCents != null;
    if (replacesBase) base = o.priceCents!;
    else extras += o.priceDeltaCents;
    duration += o.durationDeltaMinutes;
    lines.push({
      optionId: o.id,
      groupNameFr: g.nameFr,
      groupNameEn: g.nameEn,
      nameFr: o.nameFr,
      nameEn: o.nameEn,
      priceCents: replacesBase ? o.priceCents! : o.priceDeltaCents,
      durationDeltaMinutes: o.durationDeltaMinutes,
      replacesBase,
    });
  }
  const subtotal = Math.max(0, base + extras);
  duration = Math.max(15, duration);

  let discount = 0;
  let discountLabel: string | null = null;
  let promotionId: string | null = null;
  let loyaltyRewardUsed = false;
  const code = input.promoCode?.trim();

  if (input.useLoyaltyReward && code) throw badRequest("DISCOUNT_COMBINE", "A loyalty reward cannot be combined with a promo code");
  if (input.useLoyaltyReward) {
    if (!settings.loyaltyEnabled) throw badRequest("LOYALTY_DISABLED", "The loyalty program is not active");
    if (!opts.loyaltyRewardsAvailable) throw badRequest("NO_LOYALTY_REWARD", "No loyalty reward available on this account");
    discount = percentOf(subtotal, settings.loyaltyRewardPercent);
    discountLabel = `Loyalty ${settings.loyaltyRewardPercent}%`;
    loyaltyRewardUsed = true;
  } else if (code) {
    const promo = await db.promotion.findFirst({ where: { code: { equals: code, mode: "insensitive" } } });
    if (!promo || !promotionIsUsable(promo)) throw badRequest("INVALID_PROMO", "This promo code is not valid");
    if (subtotal < promo.minSubtotalCents) throw badRequest("PROMO_MINIMUM", "The order total is below this promo code's minimum");
    discount = promo.discountType === "PERCENT" ? percentOf(subtotal, Math.min(100, promo.discountValue)) : promo.discountValue;
    discount = Math.min(discount, subtotal);
    discountLabel = promo.code!.toUpperCase();
    promotionId = promo.id;
  }

  const taxable = subtotal - discount;
  const gst = settings.taxesEnabled ? rateOf(taxable, settings.gstRatePercent) : 0;
  const qst = settings.taxesEnabled ? rateOf(taxable, settings.qstRatePercent) : 0;
  const total = taxable + gst + qst;
  const deposit = computeDeposit(total, settings);

  const payInFull = Boolean(input.payInFull);
  if (payInFull && !settings.allowPayInFull) throw badRequest("PAY_IN_FULL_DISABLED", "Paying in full online is not available");

  return {
    serviceId: service.id,
    serviceNameFr: service.nameFr,
    serviceNameEn: service.nameEn,
    basePriceCents: base,
    options: lines,
    durationMinutes: duration,
    subtotalCents: subtotal,
    discountCents: discount,
    discountLabel,
    promotionId,
    loyaltyRewardUsed,
    gstCents: gst,
    qstCents: qst,
    taxCents: gst + qst,
    totalCents: total,
    depositCents: deposit,
    payInFull,
    dueNowCents: payInFull ? total : deposit,
    currency: settings.currency,
  };
}
