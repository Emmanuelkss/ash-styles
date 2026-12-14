import { env } from "../config/env.js";
import { formatMoney } from "../lib/money.js";
import { prisma } from "../lib/prisma.js";
import { decryptToken } from "../lib/tokens.js";
import { formatAppointment } from "../lib/time.js";
import * as T from "../emails/templates.js";
import { sendEmail } from "./email.js";
import { receiptPdfByNumber, paymentKindLabel, type ReceiptData } from "./receipts.js";
import { getSettings, lateFeeTiers } from "./settings.js";
import type { BusinessSettings } from "@prisma/client";

export function brandOf(s: BusinessSettings): T.Brand {
  return {
    businessName: s.businessName,
    phone: s.phone,
    email: s.email,
    address: [s.addressLine, s.city, s.province].filter(Boolean).join(", "),
    instagramUrl: s.instagramUrl,
    currency: s.currency,
  };
}

export function policyLines(s: BusinessSettings, lang: "fr" | "en"): string[] {
  const fr = lang === "fr";
  const lines: string[] = [];
  if (s.depositValue > 0) {
    const dep = s.depositType === "FIXED" ? formatMoney(s.depositValue, s.currency, lang) : `${s.depositValue} %`;
    lines.push(fr ? `Dépôt de ${dep} requis pour réserver${s.depositRefundable ? "" : " (non remboursable)"}.` : `${dep} deposit required to book${s.depositRefundable ? "" : " (non-refundable)"}.`);
  }
  lines.push(fr ? `Annulez au moins ${s.cancellationHours} h à l'avance.` : `Cancel at least ${s.cancellationHours} h in advance.`);
  for (const tier of lateFeeTiers(s)) {
    lines.push(fr ? `Retard de ${tier.minutes} min et plus : ${formatMoney(tier.feeCents, s.currency, lang)} de frais.` : `${tier.minutes}+ min late: ${formatMoney(tier.feeCents, s.currency, lang)} fee.`);
  }
  const extra = fr ? s.policyFr : s.policyEn;
  if (extra) lines.push(...extra.split("\n").map((l) => l.trim()).filter(Boolean));
  return lines;
}

export function manageUrl(reference: string, token?: string) {
  return `${env.APP_URL}/booking/manage/${reference}${token ? `?token=${encodeURIComponent(token)}` : ""}`;
}

async function loadAppointment(id: string) {
  return prisma.appointment.findUniqueOrThrow({ where: { id }, include: { customer: true, options: true, payments: true } });
}

type Loaded = Awaited<ReturnType<typeof loadAppointment>>;

export function paidCents(a: { payments: { status: string; amountCents: number; refundedCents: number }[] }) {
  return a.payments
    .filter((p) => p.status === "SUCCEEDED" || p.status === "PARTIALLY_REFUNDED" || p.status === "REFUNDED")
    .reduce((sum, p) => sum + p.amountCents - p.refundedCents, 0);
}

function emailData(a: Loaded, s: BusinessSettings, token?: string): T.AppointmentEmailData {
  const lang = a.locale;
  const paid = paidCents(a);
  return {
    reference: a.reference,
    customerName: a.customer.fullName.split(" ")[0] || a.customer.fullName,
    serviceName: lang === "fr" ? a.serviceNameFr : a.serviceNameEn,
    optionsLabel: a.options.map((o) => (lang === "fr" ? o.nameFr : o.nameEn)).join(", "),
    when: formatAppointment(a.startAt, s.timezone, lang),
    durationMinutes: Math.round((a.endAt.getTime() - a.startAt.getTime()) / 60000),
    totalCents: a.totalCents + a.lateFeeCents,
    paidCents: paid,
    balanceCents: Math.max(0, a.totalCents + a.lateFeeCents - paid),
    depositCents: a.depositCents,
    manageUrl: manageUrl(a.reference, token ?? decryptToken(a.manageTokenEnc)),
    policyLines: policyLines(s, lang),
  };
}

export async function notifyBookingCreated(appointmentId: string, manageToken?: string) {
  const s = await getSettings();
  const a = await loadAppointment(appointmentId);
  const brand = brandOf(s);
  if (s.emailBookingConfirmation) {
    const d = emailData(a, s, manageToken);
    const r = a.status === "REQUESTED" ? T.bookingRequestedEmail(brand, a.locale, d) : T.bookingConfirmedEmail(brand, a.locale, d);
    await sendEmail({ to: a.customer.email, ...r, template: a.status === "REQUESTED" ? "booking-requested" : "booking-confirmed", replyTo: s.email ?? undefined });
  }
  const adminTo = s.adminNotifyEmail || env.adminEmails.join(", ") || s.email;
  if (adminTo) {
    const r = T.adminNewBookingEmail(brand, {
      reference: a.reference,
      customerName: a.customer.fullName,
      customerEmail: a.customer.email,
      customerPhone: a.customer.phone,
      serviceName: a.serviceNameFr,
      when: formatAppointment(a.startAt, s.timezone, "fr"),
      paidCents: paidCents(a),
      notes: a.notes,
      url: `${env.APP_URL}/admin/appointments?ref=${a.reference}`,
    });
    await sendEmail({ to: adminTo, ...r, template: "admin-new-booking" });
  }
}

export async function notifyBookingConfirmed(appointmentId: string) {
  const s = await getSettings();
  if (!s.emailBookingConfirmation) return;
  const a = await loadAppointment(appointmentId);
  const r = T.bookingConfirmedEmail(brandOf(s), a.locale, emailData(a, s));
  await sendEmail({ to: a.customer.email, ...r, template: "booking-confirmed", replyTo: s.email ?? undefined });
}

async function tokenFor(reference: string) {
  const a = await prisma.appointment.findUnique({ where: { reference }, select: { manageTokenEnc: true } });
  return decryptToken(a?.manageTokenEnc);
}

export async function sendReceiptEmail(receiptNumber: string) {
  const found = await receiptPdfByNumber(receiptNumber);
  if (!found) return;
  const { receipt, pdf } = found;
  if (receipt.emailedAt) return;
  const s = await getSettings();
  const data = receipt.data as unknown as ReceiptData;
  const lang = data.locale;
  const r = T.paymentReceiptEmail(brandOf(s), lang, {
    receiptNumber: receipt.number,
    customerName: data.customer.name.split(" ")[0],
    amountCents: data.payment.amountCents,
    reference: data.appointment.reference,
    serviceName: lang === "fr" ? data.appointment.serviceNameFr : data.appointment.serviceNameEn,
    when: formatAppointment(new Date(data.appointment.startAt), data.timezone, lang),
    balanceCents: data.totals.balanceCents,
    method: `${paymentKindLabel(data.payment.kind, lang)} · ${data.payment.method}`,
    receiptUrl: manageUrl(data.appointment.reference, await tokenFor(data.appointment.reference)),
  });
  const ok = await sendEmail({
    to: data.customer.email,
    ...r,
    template: "payment-receipt",
    attachments: [{ filename: `${receipt.number}.pdf`, content: pdf, contentType: "application/pdf" }],
  });
  if (ok) await prisma.receipt.update({ where: { id: receipt.id }, data: { emailedAt: new Date() } });
}

export async function notifyReminder(appointmentId: string) {
  const s = await getSettings();
  const a = await loadAppointment(appointmentId);
  const r = T.reminderEmail(brandOf(s), a.locale, emailData(a, s));
  return sendEmail({ to: a.customer.email, ...r, template: "reminder" });
}

export async function notifyCancelled(appointmentId: string, refundCents: number) {
  const s = await getSettings();
  const a = await loadAppointment(appointmentId);
  const r = T.cancelledEmail(brandOf(s), a.locale, { ...emailData(a, s), refundCents, reason: null });
  await sendEmail({ to: a.customer.email, ...r, template: "cancelled" });
}

export async function notifyRescheduled(appointmentId: string, previousStart: Date) {
  const s = await getSettings();
  const a = await loadAppointment(appointmentId);
  const r = T.rescheduledEmail(brandOf(s), a.locale, { ...emailData(a, s), previousWhen: formatAppointment(previousStart, s.timezone, a.locale) });
  await sendEmail({ to: a.customer.email, ...r, template: "rescheduled" });
}

export async function notifyRefund(refundId: string) {
  const refund = await prisma.refund.findUniqueOrThrow({ where: { id: refundId }, include: { payment: { include: { appointment: { include: { customer: true } } } } } });
  if (refund.notifiedAt || refund.status !== "SUCCEEDED") return;
  const s = await getSettings();
  const a = refund.payment.appointment;
  const r = T.refundEmail(brandOf(s), a.locale, {
    customerName: a.customer.fullName.split(" ")[0],
    reference: a.reference,
    amountCents: refund.amountCents,
    serviceName: a.locale === "fr" ? a.serviceNameFr : a.serviceNameEn,
  });
  if (await sendEmail({ to: a.customer.email, ...r, template: "refund" })) {
    await prisma.refund.update({ where: { id: refund.id }, data: { notifiedAt: new Date() } });
  }
}
