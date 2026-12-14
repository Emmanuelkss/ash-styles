import { CalendarDays, Clock, Download, FileText, Receipt } from "lucide-react";
import { useI18n } from "../i18n";
import { dateLong, dateShort, duration, money, time } from "../lib/format";
import type { Appointment } from "../lib/types";
import { SalonAddress } from "./SalonAddress";
import { PaymentBadge, ServiceImage, StatusBadge } from "./ui";

export function receiptUrl(number: string, token?: string | null) {
  return `/api/booking/receipts/${number}${token ? `?token=${encodeURIComponent(token)}` : ""}`;
}

export function AppointmentSummary({ a }: { a: Appointment }) {
  const { L, lang } = useI18n();
  const minutes = Math.round((+new Date(a.endAt) - +new Date(a.startAt)) / 60000);
  return (
    <div className="flex flex-col gap-5 sm:flex-row">
      <ServiceImage src={a.serviceImageUrl} alt="" className="aspect-square w-full shrink-0 rounded-3xl sm:size-36" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={a.status} />
          <span className="text-xs font-semibold tracking-wider text-mauve">{a.reference}</span>
        </div>
        <h2 className="mt-2 text-3xl leading-tight">{L(a.serviceNameFr, a.serviceNameEn)}</h2>
        {a.options.length > 0 && <p className="mt-1 text-sm text-mauve">{a.options.map((o) => `${L(o.groupNameFr, o.groupNameEn)} : ${L(o.nameFr, o.nameEn)}`).join(" · ")}</p>}
        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <span className="flex items-center gap-2 capitalize">
            <CalendarDays className="size-4 text-pink-deep" /> {dateLong(a.startAt, lang)}
          </span>
          <span className="flex items-center gap-2">
            <Clock className="size-4 text-pink-deep" /> {time(a.startAt, lang)} – {time(a.endAt, lang)} ({duration(minutes, lang)})
          </span>
        </div>
        {a.notes && <p className="mt-3 rounded-2xl bg-sand/60 px-4 py-3 text-sm text-ink/75">« {a.notes} »</p>}
        <SalonAddress className="mt-4" />
      </div>
    </div>
  );
}

export function PriceBreakdown({ a }: { a: Appointment }) {
  const { t, lang } = useI18n();
  return (
    <div className="space-y-2 text-sm">
      <div className="flex justify-between">
        <span>{t("booking.subtotal")}</span>
        <span>{money(a.subtotalCents, lang)}</span>
      </div>
      {a.discountCents > 0 && (
        <div className="flex justify-between text-success">
          <span>
            {t("booking.discount")} {a.discountLabel && `(${a.discountLabel})`}
          </span>
          <span>− {money(a.discountCents, lang)}</span>
        </div>
      )}
      {a.taxCents > 0 && (
        <div className="flex justify-between">
          <span>{t("booking.taxes")}</span>
          <span>{money(a.taxCents, lang)}</span>
        </div>
      )}
      {a.lateFeeCents > 0 && (
        <div className="flex justify-between text-warning">
          <span>{t("kind.LATE_FEE")}</span>
          <span>{money(a.lateFeeCents, lang)}</span>
        </div>
      )}
      <div className="flex justify-between border-t border-line pt-2 font-semibold">
        <span>{t("booking.total")}</span>
        <span>{money(a.totalCents + a.lateFeeCents, lang)}</span>
      </div>
      <div className="flex justify-between text-success">
        <span>{t("manage.paid")}</span>
        <span>{money(a.paidCents, lang)}</span>
      </div>
      <div className="flex justify-between font-display text-xl">
        <span>{t("manage.balance")}</span>
        <span>{money(a.balanceCents, lang)}</span>
      </div>
    </div>
  );
}

export function PaymentsList({ a, token }: { a: Appointment; token?: string | null }) {
  const { t, lang } = useI18n();
  if (!a.payments.length) return <p className="text-sm text-mauve">{t("manage.noPayments")}</p>;
  return (
    <ul className="divide-y divide-line">
      {a.payments.map((p) => (
        <li key={p.id} className="flex flex-wrap items-center gap-3 py-3">
          <span className="flex size-9 items-center justify-center rounded-xl bg-blush-soft">
            <Receipt className="size-4 text-mauve" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">
              {t(`kind.${p.kind}`)} · {money(p.amountCents, lang)}
            </p>
            <p className="text-xs text-mauve">
              {p.methodDescription} {p.paidAt && `· ${dateShort(p.paidAt, lang)}`}
              {p.refundedCents > 0 && ` · ${t("pay.REFUNDED")} ${money(p.refundedCents, lang)}`}
            </p>
          </div>
          <PaymentBadge status={p.status} />
          {p.receiptNumber && (
            <a href={receiptUrl(p.receiptNumber, token)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-sand px-3 py-1.5 text-xs font-semibold hover:bg-blush">
              <Download className="size-3.5" /> PDF
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}

export function ReceiptLink({ number, token }: { number: string; token?: string | null }) {
  return (
    <a href={receiptUrl(number, token)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold underline underline-offset-2">
      <FileText className="size-4" /> {number}
    </a>
  );
}
