import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CalendarClock, CheckCircle2, MessageSquareHeart, XCircle } from "lucide-react";
import { useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { AppointmentSummary, PaymentsList, PriceBreakdown } from "../components/AppointmentDetails";
import { PayOnline } from "../components/booking/PayOnline";
import { SlotPicker } from "../components/booking/SlotPicker";
import { Button, ButtonLink, ConfirmDialog, EmptyState, Field, Input, Modal, PageLoader, Stars, Textarea } from "../components/ui";
import { useI18n } from "../i18n";
import { api, ApiError } from "../lib/api";
import { usePageTitle, useSettings } from "../lib/hooks";
import type { Appointment } from "../lib/types";
import { PolicyList } from "./Policies";

export default function ManageBooking() {
  const { reference } = useParams();
  const [params] = useSearchParams();
  const token = params.get("token");
  const payment = params.get("payment");
  const { t } = useI18n();
  usePageTitle(t("manage.title"));
  const qc = useQueryClient();
  const { data: s } = useSettings();
  const key = ["booking", reference, token];
  const { data: a, isLoading, isError } = useQuery({
    queryKey: key,
    queryFn: () => api.get<Appointment>(`/booking/bookings/${reference}${token ? `?token=${encodeURIComponent(token)}` : ""}`),
    retry: false,
    // Back from Stripe: refresh until the webhook has recorded the payment.
    refetchInterval: (q) => (payment === "success" && q.state.dataUpdateCount < 12 ? 2500 : false),
  });
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [newStart, setNewStart] = useState<string | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [review, setReview] = useState({ rating: 5, comment: "", authorName: "" });

  const onError = (e: unknown) => toast.error(e instanceof ApiError ? e.message : t("common.error"));
  const cancel = useMutation({
    mutationFn: () => api.post(`/booking/bookings/${reference}/cancel`, { token: token ?? undefined, reason: reason || undefined }),
    onSuccess: () => {
      toast.success(t("manage.cancelled"));
      setCancelOpen(false);
      qc.invalidateQueries({ queryKey: key });
    },
    onError,
  });
  const reschedule = useMutation({
    mutationFn: () => api.post(`/booking/bookings/${reference}/reschedule`, { token: token ?? undefined, startAt: newStart! }),
    onSuccess: () => {
      toast.success(t("manage.rescheduled"));
      setRescheduleOpen(false);
      qc.invalidateQueries({ queryKey: key });
    },
    onError,
  });
  const sendReview = useMutation({
    mutationFn: () => api.post(`/booking/bookings/${reference}/review`, { token: token ?? undefined, ...review }),
    onSuccess: () => {
      toast.success(t("manage.reviewThanks"));
      setReviewOpen(false);
      qc.invalidateQueries({ queryKey: key });
    },
    onError,
  });

  if (isLoading) return <PageLoader />;
  if (isError || !a)
    return (
      <div className="container-page py-20">
        <EmptyState title={t("manage.notFound")} action={<ButtonLink to="/">{t("notFound.home")}</ButtonLink>} />
      </div>
    );
  const hours = s?.payments.cancellationHours ?? 24;
  const active = ["REQUESTED", "PENDING_PAYMENT", "CONFIRMED"].includes(a.status);

  return (
    <div className="bg-cream py-10 sm:py-14">
      <div className="container-page grid max-w-5xl gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <h1 className="text-4xl">{t("manage.title")}</h1>
          {payment === "cancelled" && a.status === "PENDING_PAYMENT" && (
            <p className="flex gap-2 rounded-2xl bg-warning/10 p-4 text-sm text-warning">
              <AlertTriangle className="size-5 shrink-0" /> {t("manage.paymentCancelled")}
            </p>
          )}
          {payment === "success" && (
            <p className="flex gap-2 rounded-2xl bg-success/10 p-4 text-sm text-success">
              <CheckCircle2 className="size-5 shrink-0" /> {t("manage.paymentSuccess")}
            </p>
          )}
          {a.status === "EXPIRED" && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-sand/70 p-4 text-sm">
              <p>{t("manage.expired")}</p>
              <ButtonLink to="/booking" size="sm">
                {t("nav.book")}
              </ButtonLink>
            </div>
          )}
          <div className="card p-6 sm:p-8">
            <AppointmentSummary a={a} />
            {active && (
              <div className="mt-6 flex flex-wrap gap-3 border-t border-line pt-6">
                {a.canReschedule ? (
                  <Button variant="outline" onClick={() => (setNewStart(null), setRescheduleOpen(true))}>
                    <CalendarClock className="size-4" /> {t("manage.reschedule")}
                  </Button>
                ) : (
                  <p className="w-full rounded-2xl bg-sand/70 p-3 text-sm text-mauve">{t("manage.rescheduleClosed", { hours })}</p>
                )}
                {a.canCancel && (
                  <Button variant="ghost" className="text-danger hover:bg-danger/10" onClick={() => setCancelOpen(true)}>
                    <XCircle className="size-4" /> {t("manage.cancel")}
                  </Button>
                )}
              </div>
            )}
            {a.canReview && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-blush-soft p-4">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <MessageSquareHeart className="size-5 text-mauve" /> {t("manage.review")}
                </p>
                <Button size="sm" onClick={() => (setReview({ rating: 5, comment: "", authorName: a.customer.fullName.split(" ")[0] }), setReviewOpen(true))}>
                  {t("manage.review")}
                </Button>
              </div>
            )}
          </div>
          <div className="card p-6 sm:p-8">
            <h2 className="mb-4 text-2xl">{t("manage.payments")}</h2>
            <PaymentsList a={a} token={token} />
            <PayOnline a={a} token={token} className="mt-6 border-t border-line pt-6" />
          </div>
        </div>
        <aside className="space-y-6 lg:pt-14">
          <div className="card p-6">
            <PriceBreakdown a={a} />
          </div>
          <div className="card p-6">
            <p className="eyebrow mb-4">{t("nav.policies")}</p>
            <PolicyList compact />
          </div>
        </aside>
      </div>

      <ConfirmDialog open={cancelOpen} onClose={() => setCancelOpen(false)} onConfirm={() => cancel.mutate()} loading={cancel.isPending} danger title={t("manage.cancelConfirm")} confirmLabel={t("manage.cancel")}>
        {a.cancelIsLate ? (
          <p className="flex gap-2 rounded-2xl bg-warning/10 p-3 text-warning">
            <AlertTriangle className="size-5 shrink-0" /> {t("manage.cancelLateWarning", { hours })}
          </p>
        ) : (
          <p>{t("manage.cancelNoRefund")}</p>
        )}
        <Field label={t("manage.reason")} className="mt-4">
          <Input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
        </Field>
      </ConfirmDialog>

      <Modal
        open={rescheduleOpen}
        onClose={() => setRescheduleOpen(false)}
        title={t("manage.rescheduleTitle")}
        size="xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setRescheduleOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button onClick={() => reschedule.mutate()} disabled={!newStart} loading={reschedule.isPending}>
              {t("common.confirm")}
            </Button>
          </>
        }
      >
        <RescheduleBody a={a} value={newStart} onChange={setNewStart} />
      </Modal>

      <Modal
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        title={t("manage.review")}
        footer={
          <Button onClick={() => sendReview.mutate()} loading={sendReview.isPending} disabled={review.comment.trim().length < 5}>
            {t("common.confirm")}
          </Button>
        }
      >
        <div className="space-y-4">
          <Field label={t("manage.rating")}>
            <Stars value={review.rating} size={28} onChange={(v) => setReview({ ...review, rating: v })} />
          </Field>
          <Field label={t("manage.yourName")}>
            <Input value={review.authorName} onChange={(e) => setReview({ ...review, authorName: e.target.value })} maxLength={60} />
          </Field>
          <Field label={t("manage.comment")}>
            <Textarea value={review.comment} onChange={(e) => setReview({ ...review, comment: e.target.value })} maxLength={1500} />
          </Field>
        </div>
      </Modal>
    </div>
  );
}

/** Needs the service id: fetched by slug. */
function RescheduleBody({ a, value, onChange }: { a: Appointment; value: string | null; onChange: (v: string | null) => void }) {
  const { data } = useQuery({ queryKey: ["service", a.serviceSlug], queryFn: () => api.get<{ id: string }>(`/services/${a.serviceSlug}`) });
  if (!data) return <PageLoader />;
  return <SlotPicker serviceId={data.id} optionIds={[]} value={value} onChange={onChange} excludeAppointmentId={a.id} />;
}
