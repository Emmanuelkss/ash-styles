import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Clock, Copy, Landmark, Loader2, Store } from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { PayOnline } from "../components/booking/PayOnline";
import { AppointmentSummary, PriceBreakdown } from "../components/AppointmentDetails";
import { ButtonLink, EmptyState, PageLoader, StarIcon } from "../components/ui";
import { useI18n } from "../i18n";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { money, time } from "../lib/format";
import { usePageTitle, useSettings } from "../lib/hooks";
import type { Appointment } from "../lib/types";

export default function BookingConfirmed() {
  const { reference } = useParams();
  const [params] = useSearchParams();
  const token = params.get("token");
  const paid = params.get("payment") === "success";
  const { t, lang } = useI18n();
  const { me } = useAuth();
  const { data: s } = useSettings();
  usePageTitle(t("confirm.title"));
  const { data: a, isLoading } = useQuery({
    queryKey: ["booking", reference, token],
    queryFn: () => api.get<Appointment>(`/booking/bookings/${reference}${token ? `?token=${encodeURIComponent(token)}` : ""}`),
    // After Stripe redirects back, the webhook may land a few seconds later: poll until it does.
    refetchInterval: (q) => (q.state.data?.status === "PENDING_PAYMENT" && paid && q.state.dataUpdateCount < 40 ? 2500 : false),
  });
  if (isLoading) return <PageLoader />;
  if (!a)
    return (
      <div className="container-page py-20">
        <EmptyState title={t("manage.notFound")} />
      </div>
    );
  const manageLink = `/booking/manage/${a.reference}${token ? `?token=${encodeURIComponent(token)}` : ""}`;
  const requested = a.status === "REQUESTED";
  const pending = a.status === "PENDING_PAYMENT";
  const processing = pending && paid;
  const expired = a.status === "EXPIRED";

  return (
    <div className="bg-cream py-12 sm:py-16">
      <div className="container-page max-w-3xl">
        <div className="text-center">
          <div className="relative mx-auto flex size-20 animate-scale-in items-center justify-center rounded-full bg-ink text-pink shadow-glow">
            {processing ? <Loader2 className="size-10 animate-spin" /> : pending || expired ? <Clock className="size-10" /> : <CheckCircle2 className="size-10" />}
            {!pending && !expired && <StarIcon className="absolute -top-2 -right-2 size-7 text-pink" />}
          </div>
          <h1 className="mt-6 animate-fade-up text-5xl">
            {processing ? t("confirm.processing") : pending ? t("confirm.pendingTitle") : expired ? t("confirm.expiredTitle") : requested ? t("confirm.requestedTitle") : t("confirm.title")}
          </h1>
          <p className="mx-auto mt-4 max-w-xl animate-fade-up text-mauve">
            {processing
              ? t("confirm.processingText")
              : pending
                ? t("confirm.pendingText", { time: a.holdExpiresAt ? time(a.holdExpiresAt, lang) : "" })
                : expired
                  ? t("manage.expired")
                  : requested
                    ? t("confirm.requestedText", { deposit: money(a.depositCents, lang) })
                    : t("confirm.confirmedText")}
          </p>
          <div className="mt-6 inline-flex animate-fade-up items-center gap-3 rounded-full bg-white px-5 py-3 ring-1 ring-line">
            <span className="text-sm text-mauve">{t("confirm.reference")}</span>
            <span className="whitespace-nowrap font-display text-lg tracking-wide sm:text-xl sm:tracking-wider">{a.reference}</span>
            <button
              onClick={() => navigator.clipboard.writeText(a.reference).then(() => toast.success("✓"))}
              className="rounded-full p-1.5 hover:bg-sand"
              aria-label="Copy"
            >
              <Copy className="size-4" />
            </button>
          </div>
        </div>

        {pending && !processing && <PayOnline a={a} token={token} className="mt-8 flex flex-col items-center" />}

        <div className="card mt-10 animate-fade-up p-6 sm:p-8">
          <AppointmentSummary a={a} />
          <div className="mt-6 border-t border-line pt-6">
            <PriceBreakdown a={a} />
          </div>
        </div>

        {requested && a.depositCents > 0 && (
          <div className="card mt-6 p-6 sm:p-8">
            <h2 className="text-2xl">{t("confirm.howToPay")}</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="flex gap-3 rounded-2xl bg-blush-soft p-4 text-sm">
                <Landmark className="mt-0.5 size-5 shrink-0 text-mauve" />
                <p>{t("confirm.payInterac")}</p>
              </div>
              <div className="flex gap-3 rounded-2xl bg-sand/70 p-4 text-sm">
                <Store className="mt-0.5 size-5 shrink-0 text-mauve" />
                <p>
                  {t("confirm.payInPerson")} {s?.phone && <a href={`tel:${s.phone.replace(/[^\d+]/g, "")}`} className="font-semibold underline">{s.phone}</a>}
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="mt-8 flex flex-col items-center gap-3">
          <ButtonLink to={manageLink} variant="primary" size="lg">
            {t("confirm.manage")}
          </ButtonLink>
          <p className="max-w-md text-center text-xs text-mauve">{t("confirm.saveLink")}</p>
          {!me && (
            <p className="mt-4 text-center text-sm">
              {t("confirm.addAccount")}{" "}
              <Link to="/register" className="font-semibold underline underline-offset-2">
                {t("auth.register")}
              </Link>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
