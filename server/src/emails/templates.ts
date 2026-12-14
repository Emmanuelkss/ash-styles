import { env } from "../config/env.js";
import { formatMoney } from "../lib/money.js";

export type Lang = "fr" | "en";

export interface Brand {
  businessName: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  instagramUrl?: string | null;
  currency: string;
}

export interface Rendered {
  subject: string;
  html: string;
  text: string;
}

const C = { ink: "#17111a", mauve: "#8c6670", pink: "#e98bb1", blush: "#f8dbe4", cream: "#fbf6f3", line: "#eadfe2" };

function esc(s: unknown): string {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

const t = (lang: Lang, fr: string, en: string) => (lang === "fr" ? fr : en);

function button(href: string, label: string) {
  return `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:24px 0"><tr><td style="background:${C.ink};border-radius:999px">
<a href="${esc(href)}" style="display:inline-block;padding:14px 28px;color:#fff;font-weight:600;text-decoration:none;font-family:Arial,sans-serif;font-size:15px">${esc(label)}</a></td></tr></table>`;
}

function rows(items: [string, string][]) {
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin:16px 0;font-family:Arial,sans-serif;font-size:14px">${items
    .map(
      ([k, v]) =>
        `<tr><td style="padding:10px 0;color:${C.mauve};border-bottom:1px solid ${C.line}">${esc(k)}</td><td style="padding:10px 0;text-align:right;color:${C.ink};font-weight:600;border-bottom:1px solid ${C.line}">${esc(v)}</td></tr>`,
    )
    .join("")}</table>`;
}

function layout(brand: Brand, lang: Lang, title: string, bodyHtml: string): string {
  const footer = [brand.address, brand.phone, brand.email].filter(Boolean).map(esc).join(" · ");
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title></head>
<body style="margin:0;background:${C.cream};padding:24px 12px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#fff;border-radius:20px;overflow:hidden;border:1px solid ${C.line}">
<tr><td style="background:${C.ink};padding:28px 32px;text-align:center">
<img src="${esc(env.APP_URL.replace(/\/$/, ""))}/brand/logo-email.png" width="200" alt="${esc(brand.businessName)} · Hair by Ash" style="display:block;margin:0 auto;width:200px;max-width:70%;height:auto;border:0;color:${C.pink};font-family:Georgia,serif;font-size:24px">
</td></tr>
<tr><td style="padding:32px;font-family:Arial,sans-serif;color:${C.ink};font-size:15px;line-height:1.6">
<h1 style="font-family:Georgia,'Times New Roman',serif;font-weight:400;font-size:26px;margin:0 0 16px;color:${C.ink}">${esc(title)}</h1>
${bodyHtml}
</td></tr>
<tr><td style="background:${C.blush};padding:20px 32px;text-align:center;font-family:Arial,sans-serif;font-size:12px;color:${C.mauve}">
${footer}${brand.instagramUrl ? `<br><a href="${esc(brand.instagramUrl)}" style="color:${C.mauve}">Instagram</a>` : ""}
<br><a href="${esc(env.APP_URL)}" style="color:${C.mauve}">${esc(env.APP_URL.replace(/^https?:\/\//, ""))}</a>
</td></tr></table></td></tr></table></body></html>`;
}

function textify(lines: (string | false | null | undefined)[]) {
  return lines.filter(Boolean).join("\n");
}

export interface AppointmentEmailData {
  reference: string;
  customerName: string;
  serviceName: string;
  optionsLabel: string;
  when: string;
  durationMinutes: number;
  totalCents: number;
  paidCents: number;
  balanceCents: number;
  depositCents: number;
  manageUrl: string;
  policyLines: string[];
}

function appointmentRows(d: AppointmentEmailData, lang: Lang, currency: string): [string, string][] {
  const r: [string, string][] = [
    [t(lang, "Référence", "Reference"), d.reference],
    [t(lang, "Service", "Service"), d.serviceName + (d.optionsLabel ? ` — ${d.optionsLabel}` : "")],
    [t(lang, "Date et heure", "Date & time"), d.when],
    [t(lang, "Durée estimée", "Estimated duration"), `${Math.floor(d.durationMinutes / 60)} h ${String(d.durationMinutes % 60).padStart(2, "0")}`],
    [t(lang, "Total", "Total"), formatMoney(d.totalCents, currency, lang)],
    [t(lang, "Payé", "Paid"), formatMoney(d.paidCents, currency, lang)],
  ];
  if (d.balanceCents > 0) r.push([t(lang, "Solde à payer", "Balance due"), formatMoney(d.balanceCents, currency, lang)]);
  return r;
}

/** Salon address with a directions link, shown under every appointment summary. */
function where(brand: Brand, lang: Lang) {
  if (!brand.address) return "";
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(brand.address)}`;
  return `<div style="background:${C.blush};border-radius:14px;padding:16px 20px;margin:8px 0 16px;font-size:14px">
<strong>📍 ${t(lang, "Adresse du salon", "Salon address")}</strong><br>${esc(brand.address)}<br>
<a href="${maps}" style="color:${C.ink};font-weight:600">${t(lang, "Itinéraire", "Get directions")} →</a></div>`;
}

function policies(d: AppointmentEmailData, lang: Lang) {
  if (!d.policyLines.length) return "";
  return `<div style="background:${C.cream};border-radius:14px;padding:16px 20px;margin-top:8px;font-size:13px;color:${C.mauve}">
<strong style="color:${C.ink}">${t(lang, "Nos politiques", "Our policies")}</strong><ul style="margin:8px 0 0;padding-left:18px">${d.policyLines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul></div>`;
}

export function bookingConfirmedEmail(brand: Brand, lang: Lang, d: AppointmentEmailData): Rendered {
  const title = t(lang, "Votre rendez-vous est confirmé", "Your appointment is confirmed");
  const html = layout(
    brand,
    lang,
    title,
    `<p>${t(lang, "Bonjour", "Hi")} ${esc(d.customerName)},</p>
<p>${t(lang, "Merci d'avoir réservé chez", "Thank you for booking with")} ${esc(brand.businessName)}! ${t(lang, "Voici les détails de votre rendez-vous.", "Here are your appointment details.")}</p>
${rows(appointmentRows(d, lang, brand.currency))}${where(brand, lang)}
${button(d.manageUrl, t(lang, "Gérer mon rendez-vous", "Manage my appointment"))}
${policies(d, lang)}
<p style="margin-top:24px">${t(lang, "À très bientôt", "See you soon")} &#9733;</p>`,
  );
  return {
    subject: `${title} — ${d.reference}`,
    html,
    text: textify([title, "", ...appointmentRows(d, lang, brand.currency).map(([k, v]) => `${k}: ${v}`), "", d.manageUrl, "", ...d.policyLines]),
  };
}

export function bookingRequestedEmail(brand: Brand, lang: Lang, d: AppointmentEmailData): Rendered {
  const title = t(lang, "Demande de rendez-vous reçue", "Appointment request received");
  const dep = formatMoney(d.depositCents, brand.currency, lang);
  const html = layout(
    brand,
    lang,
    title,
    `<p>${t(lang, "Bonjour", "Hi")} ${esc(d.customerName)},</p>
<p>${t(lang, "Votre plage horaire est réservée pour vous.", "Your time slot is reserved for you.")} ${
      d.depositCents > 0
        ? t(lang, `Pour confirmer, envoyez le dépôt de <strong>${esc(dep)}</strong> (virement Interac ou en personne). Vous recevrez une confirmation dès sa réception.`, `To confirm it, send the <strong>${esc(dep)}</strong> deposit (Interac e-Transfer or in person). You'll get a confirmation as soon as it's received.`)
        : t(lang, "Vous recevrez une confirmation sous peu.", "You'll receive a confirmation shortly.")
    }</p>
${rows(appointmentRows(d, lang, brand.currency))}${where(brand, lang)}
${button(d.manageUrl, t(lang, "Voir mon rendez-vous", "View my appointment"))}
${policies(d, lang)}`,
  );
  return { subject: `${title} — ${d.reference}`, html, text: textify([title, ...appointmentRows(d, lang, brand.currency).map(([k, v]) => `${k}: ${v}`), d.manageUrl, ...d.policyLines]) };
}

export interface ReceiptEmailData {
  receiptNumber: string;
  customerName: string;
  amountCents: number;
  reference: string;
  serviceName: string;
  when: string;
  balanceCents: number;
  method: string;
  receiptUrl: string;
}

export function paymentReceiptEmail(brand: Brand, lang: Lang, d: ReceiptEmailData): Rendered {
  const title = t(lang, "Paiement reçu — merci!", "Payment received — thank you!");
  const r: [string, string][] = [
    [t(lang, "Reçu n°", "Receipt #"), d.receiptNumber],
    [t(lang, "Rendez-vous", "Appointment"), d.reference],
    [t(lang, "Service", "Service"), d.serviceName],
    [t(lang, "Date", "Date"), d.when],
    [t(lang, "Montant payé", "Amount paid"), formatMoney(d.amountCents, brand.currency, lang)],
    [t(lang, "Mode de paiement", "Payment method"), d.method],
  ];
  if (d.balanceCents > 0) r.push([t(lang, "Solde restant", "Remaining balance"), formatMoney(d.balanceCents, brand.currency, lang)]);
  const html = layout(
    brand,
    lang,
    title,
    `<p>${t(lang, "Bonjour", "Hi")} ${esc(d.customerName)},</p>
<p>${t(lang, "Nous avons bien reçu votre paiement. Votre reçu officiel est joint en PDF.", "We received your payment. Your official receipt is attached as a PDF.")}</p>
${rows(r)}
${button(d.receiptUrl, t(lang, "Télécharger le reçu", "Download receipt"))}`,
  );
  return { subject: `${t(lang, "Reçu", "Receipt")} ${d.receiptNumber} — ${brand.businessName}`, html, text: textify([title, ...r.map(([k, v]) => `${k}: ${v}`), d.receiptUrl]) };
}

export function reminderEmail(brand: Brand, lang: Lang, d: AppointmentEmailData): Rendered {
  const title = t(lang, "Rappel de votre rendez-vous", "Appointment reminder");
  const html = layout(
    brand,
    lang,
    title,
    `<p>${t(lang, "Bonjour", "Hi")} ${esc(d.customerName)},</p>
<p>${t(lang, "Petit rappel : on vous attend bientôt!", "A quick reminder: we'll see you soon!")}</p>
${rows(appointmentRows(d, lang, brand.currency))}${where(brand, lang)}
${button(d.manageUrl, t(lang, "Voir mon rendez-vous", "View my appointment"))}
${policies(d, lang)}`,
  );
  return { subject: `${title} — ${d.when}`, html, text: textify([title, d.when, d.serviceName, d.manageUrl, ...d.policyLines]) };
}

export function cancelledEmail(brand: Brand, lang: Lang, d: AppointmentEmailData & { refundCents: number; reason?: string | null }): Rendered {
  const title = t(lang, "Rendez-vous annulé", "Appointment cancelled");
  const refundLine =
    d.refundCents > 0
      ? t(lang, `Un remboursement de ${formatMoney(d.refundCents, brand.currency, lang)} a été lancé.`, `A refund of ${formatMoney(d.refundCents, brand.currency, lang)} has been initiated.`)
      : d.paidCents > 0
        ? t(lang, "Conformément à nos politiques, le dépôt n'est pas remboursable.", "As per our policies, the deposit is non-refundable.")
        : "";
  const html = layout(
    brand,
    lang,
    title,
    `<p>${t(lang, "Bonjour", "Hi")} ${esc(d.customerName)},</p>
<p>${t(lang, "Votre rendez-vous a été annulé.", "Your appointment has been cancelled.")}${d.reason ? ` ${esc(d.reason)}` : ""}</p>
${rows([
  [t(lang, "Référence", "Reference"), d.reference],
  [t(lang, "Service", "Service"), d.serviceName],
  [t(lang, "Date prévue", "Scheduled for"), d.when],
])}
${refundLine ? `<p>${esc(refundLine)}</p>` : ""}
${button(`${env.APP_URL}/booking`, t(lang, "Réserver un autre moment", "Book another time"))}`,
  );
  return { subject: `${title} — ${d.reference}`, html, text: textify([title, d.reference, d.when, refundLine]) };
}

export function rescheduledEmail(brand: Brand, lang: Lang, d: AppointmentEmailData & { previousWhen: string }): Rendered {
  const title = t(lang, "Rendez-vous déplacé", "Appointment rescheduled");
  const html = layout(
    brand,
    lang,
    title,
    `<p>${t(lang, "Bonjour", "Hi")} ${esc(d.customerName)},</p>
<p>${t(lang, "Votre rendez-vous a été déplacé.", "Your appointment has been moved.")} <span style="color:${C.mauve};text-decoration:line-through">${esc(d.previousWhen)}</span></p>
${rows(appointmentRows(d, lang, brand.currency))}${where(brand, lang)}
${button(d.manageUrl, t(lang, "Gérer mon rendez-vous", "Manage my appointment"))}`,
  );
  return { subject: `${title} — ${d.reference}`, html, text: textify([title, `${d.previousWhen} → ${d.when}`, d.manageUrl]) };
}

export function refundEmail(brand: Brand, lang: Lang, d: { customerName: string; reference: string; amountCents: number; serviceName: string }): Rendered {
  const title = t(lang, "Remboursement confirmé", "Refund confirmed");
  const html = layout(
    brand,
    lang,
    title,
    `<p>${t(lang, "Bonjour", "Hi")} ${esc(d.customerName)},</p>
<p>${t(
      lang,
      `Votre remboursement de <strong>${esc(formatMoney(d.amountCents, brand.currency, lang))}</strong> a été traité. Selon votre banque, il peut prendre 5 à 10 jours ouvrables avant d'apparaître sur votre relevé.`,
      `Your refund of <strong>${esc(formatMoney(d.amountCents, brand.currency, lang))}</strong> has been processed. Depending on your bank, it can take 5–10 business days to appear on your statement.`,
    )}</p>
${rows([
  [t(lang, "Référence", "Reference"), d.reference],
  [t(lang, "Service", "Service"), d.serviceName],
])}`,
  );
  return { subject: `${title} — ${d.reference}`, html, text: textify([title, d.reference, formatMoney(d.amountCents, brand.currency, lang)]) };
}

export function verifyEmailEmail(brand: Brand, lang: Lang, d: { name: string; url: string }): Rendered {
  const title = t(lang, "Confirmez votre adresse courriel", "Confirm your email address");
  const html = layout(
    brand,
    lang,
    title,
    `<p>${t(lang, "Bonjour", "Hi")} ${esc(d.name)},</p>
<p>${t(lang, "Bienvenue! Confirmez votre adresse pour accéder à vos rendez-vous et reçus.", "Welcome! Confirm your address to access your appointments and receipts.")}</p>
${button(d.url, t(lang, "Confirmer mon courriel", "Confirm my email"))}
<p style="font-size:13px;color:${C.mauve}">${t(lang, "Ce lien expire dans 48 heures.", "This link expires in 48 hours.")}</p>`,
  );
  return { subject: title, html, text: textify([title, d.url]) };
}

export function passwordResetEmail(brand: Brand, lang: Lang, d: { name: string; url: string }): Rendered {
  const title = t(lang, "Réinitialiser votre mot de passe", "Reset your password");
  const html = layout(
    brand,
    lang,
    title,
    `<p>${t(lang, "Bonjour", "Hi")} ${esc(d.name)},</p>
<p>${t(lang, "Vous avez demandé à réinitialiser votre mot de passe.", "You asked to reset your password.")}</p>
${button(d.url, t(lang, "Choisir un nouveau mot de passe", "Choose a new password"))}
<p style="font-size:13px;color:${C.mauve}">${t(lang, "Ce lien expire dans 1 heure. Si vous n'avez rien demandé, ignorez ce courriel.", "This link expires in 1 hour. If you didn't ask for this, ignore this email.")}</p>`,
  );
  return { subject: title, html, text: textify([title, d.url]) };
}

export function adminNewBookingEmail(brand: Brand, d: { reference: string; customerName: string; customerEmail: string; customerPhone: string; serviceName: string; when: string; paidCents: number; notes?: string | null; url: string }): Rendered {
  const title = `Nouveau rendez-vous · ${d.reference}`;
  const html = layout(
    brand,
    "fr",
    title,
    `${rows([
      ["Cliente / client", d.customerName],
      ["Courriel", d.customerEmail],
      ["Téléphone", d.customerPhone],
      ["Service", d.serviceName],
      ["Date", d.when],
      ["Payé en ligne", formatMoney(d.paidCents, brand.currency, "fr")],
    ])}${d.notes ? `<p><strong>Notes :</strong> ${esc(d.notes)}</p>` : ""}${button(d.url, "Ouvrir dans le tableau de bord")}`,
  );
  return { subject: title, html, text: textify([title, d.customerName, d.when, d.url]) };
}

export function contactMessageEmail(brand: Brand, d: { name: string; email: string; phone?: string; message: string }): Rendered {
  const title = `Message du site web — ${d.name}`;
  const html = layout(
    brand,
    "fr",
    title,
    `${rows([
      ["Nom", d.name],
      ["Courriel", d.email],
      ["Téléphone", d.phone || "—"],
    ])}<p style="white-space:pre-wrap">${esc(d.message)}</p>`,
  );
  return { subject: title, html, text: textify([title, d.email, d.phone, "", d.message]) };
}

export function newsletterWelcomeEmail(brand: Brand, lang: Lang, d: { unsubscribeUrl: string }): Rendered {
  const title = t(lang, "Bienvenue dans la communauté Ash Styles", "Welcome to the Ash Styles community");
  const html = layout(
    brand,
    lang,
    title,
    `<p>${t(lang, "Merci de votre inscription! Vous serez la première personne informée de nos promotions et nouveaux styles.", "Thanks for subscribing! You'll be the first to hear about promotions and new styles.")}</p>
${button(`${env.APP_URL}/services`, t(lang, "Découvrir nos styles", "Explore our styles"))}
<p style="font-size:12px;color:${C.mauve}"><a href="${esc(d.unsubscribeUrl)}" style="color:${C.mauve}">${t(lang, "Se désabonner", "Unsubscribe")}</a></p>`,
  );
  return { subject: title, html, text: textify([title, d.unsubscribeUrl]) };
}
