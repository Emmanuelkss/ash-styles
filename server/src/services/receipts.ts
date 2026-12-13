import type { Prisma } from "@prisma/client";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import PDFDocument from "pdfkit";
import { formatMoney } from "../lib/money.js";
import { prisma } from "../lib/prisma.js";
import { formatAppointment } from "../lib/time.js";
import { getSettings } from "./settings.js";

// Brand logo (transparent PNG), at server/assets/logo.png in both src and dist layouts.
const LOGO = fileURLToPath(new URL("../../assets/logo.png", import.meta.url));

export interface ReceiptData {
  business: { name: string; address: string; phone: string | null; email: string | null; gstNumber: string | null; qstNumber: string | null };
  locale: "fr" | "en";
  currency: string;
  timezone: string;
  customer: { name: string; email: string; phone: string };
  appointment: { reference: string; startAt: string; serviceNameFr: string; serviceNameEn: string; options: { fr: string; en: string; priceCents: number }[] };
  pricing: { subtotalCents: number; discountCents: number; discountLabel: string | null; gstCents: number; qstCents: number; taxCents: number; totalCents: number; lateFeeCents: number };
  payment: { kind: string; amountCents: number; method: string; transactionId: string; paidAt: string; status: string; provider: string };
  totals: { paidToDateCents: number; balanceCents: number };
}

const KIND_LABEL: Record<string, [string, string]> = {
  DEPOSIT: ["Dépôt", "Deposit"],
  FULL: ["Paiement complet", "Full payment"],
  BALANCE: ["Paiement du solde", "Balance payment"],
  LATE_FEE: ["Frais de retard", "Late fee"],
};

export function paymentKindLabel(kind: string, lang: "fr" | "en") {
  const l = KIND_LABEL[kind] ?? [kind, kind];
  return lang === "fr" ? l[0] : l[1];
}

/** Creates the receipt for a succeeded payment (idempotent). Call inside the payment transaction. */
export async function createReceipt(tx: Prisma.TransactionClient, paymentId: string) {
  const existing = await tx.receipt.findUnique({ where: { paymentId } });
  if (existing) return existing;
  const payment = await tx.payment.findUniqueOrThrow({
    where: { id: paymentId },
    include: { appointment: { include: { options: true, payments: true, customer: true } } },
  });
  const s = await getSettings(tx);
  const a = payment.appointment;
  const paidToDate = a.payments
    .filter((p) => p.status === "SUCCEEDED" || p.status === "PARTIALLY_REFUNDED" || p.id === payment.id)
    .reduce((sum, p) => sum + p.amountCents - p.refundedCents, 0);
  const gst = s.taxesEnabled ? Math.round((a.taxCents * s.gstRatePercent) / (s.gstRatePercent + s.qstRatePercent || 1)) : 0;
  const data: ReceiptData = {
    business: {
      name: s.businessName,
      address: [s.addressLine, s.city, s.province, s.postalCode].filter(Boolean).join(", "),
      phone: s.phone,
      email: s.email,
      gstNumber: s.gstNumber,
      qstNumber: s.qstNumber,
    },
    locale: a.locale,
    currency: payment.currency,
    timezone: s.timezone,
    customer: { name: a.customer.fullName, email: a.customer.email, phone: a.customer.phone },
    appointment: {
      reference: a.reference,
      startAt: a.startAt.toISOString(),
      serviceNameFr: a.serviceNameFr,
      serviceNameEn: a.serviceNameEn,
      options: a.options.map((o) => ({ fr: `${o.groupNameFr}: ${o.nameFr}`, en: `${o.groupNameEn}: ${o.nameEn}`, priceCents: o.priceCents })),
    },
    pricing: {
      subtotalCents: a.subtotalCents,
      discountCents: a.discountCents,
      discountLabel: a.discountLabel,
      gstCents: gst,
      qstCents: a.taxCents - gst,
      taxCents: a.taxCents,
      totalCents: a.totalCents,
      lateFeeCents: a.lateFeeCents,
    },
    payment: {
      kind: payment.kind,
      amountCents: payment.amountCents,
      method: payment.methodDescription ?? (payment.provider === "IN_PERSON" ? "En personne / In person" : "Carte / Card"),
      transactionId: payment.stripePaymentIntentId ?? payment.id,
      paidAt: (payment.paidAt ?? new Date()).toISOString(),
      status: "SUCCEEDED",
      provider: payment.provider,
    },
    totals: { paidToDateCents: paidToDate, balanceCents: Math.max(0, a.totalCents + a.lateFeeCents - paidToDate) },
  };
  const [{ nextval }] = await tx.$queryRaw<{ nextval: bigint }[]>`SELECT nextval('receipt_number_seq')`;
  const number = `ASR-${new Date().getFullYear()}-${String(nextval).padStart(6, "0")}`;
  return tx.receipt.create({ data: { number, paymentId, data: data as unknown as Prisma.InputJsonValue } });
}

const PINK = "#e98bb1";
const MAUVE = "#8c6670";
const INK = "#17111a";
const LINE = "#eadfe2";

function star(doc: PDFKit.PDFDocument, cx: number, cy: number, r: number) {
  const pts: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const ang = (Math.PI / 5) * i - Math.PI / 2;
    pts.push([cx + rad * Math.cos(ang), cy + rad * Math.sin(ang)]);
  }
  doc.polygon(...pts).fill(PINK);
}

/** Renders a receipt to PDF from its stored snapshot. */
export function renderReceiptPdf(number: string, issuedAt: Date, data: ReceiptData, refundedCents = 0): Promise<Buffer> {
  const lang = data.locale;
  const L = (fr: string, en: string) => (lang === "fr" ? fr : en);
  const money = (c: number) => formatMoney(c, data.currency, lang);
  const doc = new PDFDocument({ size: "LETTER", margin: 50, info: { Title: `${L("Reçu", "Receipt")} ${number}`, Author: data.business.name } });
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve) => doc.on("end", () => resolve(Buffer.concat(chunks))));

  // Header band
  doc.rect(0, 0, doc.page.width, 110).fill(INK);
  if (existsSync(LOGO)) {
    doc.image(LOGO, 46, 16, { height: 78 });
  } else {
    star(doc, 70, 55, 22);
    doc.fillColor(PINK).font("Helvetica-Bold").fontSize(24).text(data.business.name.toUpperCase(), 100, 38);
    doc.fillColor("#f8dbe4").font("Helvetica").fontSize(9).text("HAIR BY ASH", 101, 66, { characterSpacing: 3 });
  }
  doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(16).text(L("REÇU", "RECEIPT"), 350, 36, { width: 212, align: "right" });
  doc.font("Helvetica").fontSize(10).text(number, 350, 58, { width: 212, align: "right" });

  // Business + customer
  let y = 135;
  doc.fillColor(MAUVE).fontSize(8).text(L("DE", "FROM"), 50, y).text(L("FACTURÉ À", "BILLED TO"), 320, y);
  y += 14;
  doc.fillColor(INK).font("Helvetica-Bold").fontSize(11).text(data.business.name, 50, y).text(data.customer.name, 320, y);
  doc.font("Helvetica").fontSize(9).fillColor("#3d3340");
  doc.text([data.business.address, data.business.phone, data.business.email].filter(Boolean).join("\n"), 50, y + 16, { width: 240 });
  doc.text([data.customer.email, data.customer.phone].filter(Boolean).join("\n"), 320, y + 16, { width: 240 });

  // Meta
  y = 230;
  const meta: [string, string][] = [
    [L("Date du paiement", "Payment date"), new Date(data.payment.paidAt).toLocaleString(lang === "fr" ? "fr-CA" : "en-CA", { timeZone: data.timezone })],
    [L("Référence du rendez-vous", "Booking reference"), data.appointment.reference],
    [L("Rendez-vous", "Appointment"), formatAppointment(new Date(data.appointment.startAt), data.timezone, lang)],
    [L("N° de transaction", "Transaction ID"), data.payment.transactionId],
    [L("Mode de paiement", "Payment method"), data.payment.method],
    [L("Statut", "Status"), refundedCents > 0 ? L(`Payé — remboursé ${money(refundedCents)}`, `Paid — refunded ${money(refundedCents)}`) : L("Payé", "Paid")],
  ];
  doc.roundedRect(50, y, 512, meta.length * 18 + 16, 8).fill("#fbf6f3");
  meta.forEach(([k, v], i) => {
    doc.fillColor(MAUVE).font("Helvetica").fontSize(9).text(k, 64, y + 10 + i * 18);
    doc.fillColor(INK).font("Helvetica-Bold").text(v, 230, y + 10 + i * 18, { width: 320, align: "right" });
  });

  // Line items
  y += meta.length * 18 + 40;
  doc.fillColor(MAUVE).font("Helvetica-Bold").fontSize(9).text(L("DESCRIPTION", "DESCRIPTION"), 50, y).text(L("MONTANT", "AMOUNT"), 400, y, { width: 162, align: "right" });
  y += 16;
  doc.moveTo(50, y).lineTo(562, y).strokeColor(LINE).stroke();
  y += 8;
  const line = (label: string, amount: string, bold = false, color = INK) => {
    doc.fillColor(color).font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(10).text(label, 50, y, { width: 340 });
    doc.text(amount, 400, y, { width: 162, align: "right" });
    y += 20;
  };
  line(lang === "fr" ? data.appointment.serviceNameFr : data.appointment.serviceNameEn, "", true);
  for (const o of data.appointment.options) line(`   ${lang === "fr" ? o.fr : o.en}`, o.priceCents ? money(o.priceCents) : "", false, "#3d3340");
  doc.moveTo(50, y).lineTo(562, y).strokeColor(LINE).stroke();
  y += 10;
  line(L("Prix d'origine", "Original price"), money(data.pricing.subtotalCents));
  if (data.pricing.discountCents) line(`${L("Rabais", "Discount")}${data.pricing.discountLabel ? ` (${data.pricing.discountLabel})` : ""}`, `− ${money(data.pricing.discountCents)}`);
  if (data.pricing.taxCents) {
    line(`TPS / GST${data.business.gstNumber ? ` (${data.business.gstNumber})` : ""}`, money(data.pricing.gstCents));
    line(`TVQ / QST${data.business.qstNumber ? ` (${data.business.qstNumber})` : ""}`, money(data.pricing.qstCents));
  }
  if (data.pricing.lateFeeCents) line(L("Frais de retard", "Late fee"), money(data.pricing.lateFeeCents));
  line(L("Total du service", "Service total"), money(data.pricing.totalCents + data.pricing.lateFeeCents), true);

  y += 6;
  doc.roundedRect(50, y, 512, 74, 8).fill(INK);
  doc.fillColor("#f8dbe4").font("Helvetica").fontSize(9).text(`${paymentKindLabel(data.payment.kind, lang)} — ${L("montant payé", "amount paid")}`, 66, y + 12);
  doc.fillColor(PINK).font("Helvetica-Bold").fontSize(22).text(money(data.payment.amountCents), 66, y + 28);
  doc.fillColor("#ffffff").font("Helvetica").fontSize(9)
    .text(`${L("Payé à ce jour", "Paid to date")}: ${money(data.totals.paidToDateCents)}`, 300, y + 18, { width: 246, align: "right" })
    .text(`${L("Solde restant", "Remaining balance")}: ${money(data.totals.balanceCents)}`, 300, y + 36, { width: 246, align: "right" });

  doc.fillColor(MAUVE).font("Helvetica").fontSize(8).text(
    L(
      `Reçu émis le ${issuedAt.toLocaleDateString("fr-CA")}. Merci de votre confiance! Les dépôts ne sont pas remboursables.`,
      `Receipt issued on ${issuedAt.toLocaleDateString("en-CA")}. Thank you for your trust! Deposits are non-refundable.`,
    ),
    50,
    700,
    { width: 512, align: "center" },
  );
  doc.end();
  return done;
}

export async function receiptPdfByNumber(number: string) {
  const r = await prisma.receipt.findUnique({ where: { number }, include: { payment: true } });
  if (!r) return null;
  const pdf = await renderReceiptPdf(r.number, r.issuedAt, r.data as unknown as ReceiptData, r.payment.refundedCents);
  return { receipt: r, pdf };
}
