import { LoyaltyCardArt } from "../../components/brand";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { CalendarPlus, ChevronRight, Download, Gift, MailWarning } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { receiptUrl } from "../../components/AppointmentDetails";
import { Button, ButtonLink, Checkbox, EmptyState, Field, Input, PageLoader, PaymentBadge, Select, ServiceImage, StarIcon, StatusBadge, Tabs } from "../../components/ui";
import { useI18n } from "../../i18n";
import { api, ApiError } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { dateLong, dateShort, money, time } from "../../lib/format";
import { usePageTitle, useSettings } from "../../lib/hooks";
import type { Appointment, Locale, PaymentInfo } from "../../lib/types";

type PaymentRow = PaymentInfo & { reference: string; serviceNameFr: string; serviceNameEn: string; startAt: string };
interface Overview {
  appointments: Appointment[];
  payments: PaymentRow[];
  receipts: PaymentRow[];
  loyalty: { stamps: number; rewards: number };
}
type Tab = "appointments" | "payments" | "receipts" | "profile";

function AppointmentRow({ a }: { a: Appointment }) {
  const { L, lang } = useI18n();
  return (
    <Link to={`/booking/manage/${a.reference}`} className="group flex items-center gap-4 rounded-3xl bg-white p-3 ring-1 ring-line transition hover:shadow-soft">
      <ServiceImage src={a.serviceImageUrl} alt="" className="size-16 shrink-0 rounded-2xl sm:size-20" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-display text-lg">{L(a.serviceNameFr, a.serviceNameEn)}</p>
        <p className="text-sm text-mauve capitalize">
          {dateLong(a.startAt, lang)} · {time(a.startAt, lang)}
        </p>
        <div className="mt-1.5 sm:hidden">
          <StatusBadge status={a.status} />
        </div>
      </div>
      <div className="hidden text-right sm:block">
        <StatusBadge status={a.status} />
        <p className="mt-1.5 text-xs text-mauve">{money(a.totalCents + a.lateFeeCents, lang)}</p>
      </div>
      <ChevronRight className="size-5 text-mauve transition group-hover:translate-x-0.5" />
    </Link>
  );
}

function LoyaltyCard({ stamps, rewards }: { stamps: number; rewards: number }) {
  const { t } = useI18n();
  const { data: s } = useSettings();
  if (!s?.loyalty.enabled) return null;
  const total = s.loyalty.stampsRequired;
  return (
    <div className="overflow-hidden rounded-3xl bg-mauve p-2 shadow-soft">
      <div className="rounded-[1.25rem] bg-blush p-5">
        <div className="flex items-center justify-between">
          <p className="font-display text-xl text-mauve italic">{t("account.loyalty")}</p>
          <span className="text-xs font-bold text-mauve">{t("account.loyaltyProgress", { n: stamps, total })}</span>
        </div>
        {total === 5 ? (
          <LoyaltyCardArt stamps={stamps} className="mt-4 !rounded-2xl" />
        ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          {Array.from({ length: total }).map((_, i) => (
            <div key={i} className={clsx("flex size-11 items-center justify-center rounded-full bg-white", i < stamps && "shadow-soft")}>
              <StarIcon className={clsx("size-6", i < stamps ? "text-pink" : "text-mauve/20")} />
            </div>
          ))}
          <div className="flex size-11 items-center justify-center rounded-full bg-ink text-sm font-bold text-pink">{s.loyalty.rewardPercent}%</div>
        </div>
        )}
        <p className="mt-4 text-sm text-ink/80">
          {rewards > 0 ? (
            <span className="flex items-center gap-2 font-semibold text-ink">
              <Gift className="size-4" /> {t("account.loyaltyReward", { n: rewards, p: s.loyalty.rewardPercent })}
            </span>
          ) : (
            t("account.loyaltyNext", { n: total - stamps, p: s.loyalty.rewardPercent })
          )}
        </p>
      </div>
    </div>
  );
}

function Profile() {
  const { t, setLang } = useI18n();
  const { me, refresh } = useAuth();
  const [form, setForm] = useState({ fullName: "", phone: "", locale: "fr" as Locale, marketingOptIn: false });
  const [emailForm, setEmailForm] = useState({ email: "", password: "" });
  const [pw, setPw] = useState({ currentPassword: "", newPassword: "" });
  useEffect(() => {
    if (me) {
      setForm({ fullName: me.customer?.fullName ?? "", phone: me.customer?.phone ?? "", locale: me.customer?.locale ?? "fr", marketingOptIn: me.customer?.marketingOptIn ?? false });
      setEmailForm({ email: me.email, password: "" });
    }
  }, [me]);
  const onError = (e: unknown) => toast.error(e instanceof ApiError ? e.message : t("common.error"));
  const save = useMutation({
    mutationFn: () => api.patch("/account/profile", form),
    onSuccess: async () => {
      setLang(form.locale);
      await refresh();
      toast.success(t("account.saved"));
    },
    onError,
  });
  const saveEmail = useMutation({
    mutationFn: () => api.patch("/account/email", emailForm),
    onSuccess: async () => {
      await refresh();
      toast.success(t("account.emailChanged"));
    },
    onError,
  });
  const savePw = useMutation({
    mutationFn: () => api.post("/auth/change-password", pw),
    onSuccess: () => {
      setPw({ currentPassword: "", newPassword: "" });
      toast.success(t("account.passwordChanged"));
    },
    onError,
  });
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <form
        className="card space-y-4 p-6 lg:row-span-2"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <h3 className="text-2xl">{t("account.profileTitle")}</h3>
        <Field label={t("booking.fullName")}>
          <Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required />
        </Field>
        <Field label={t("booking.phone")}>
          <Input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
        </Field>
        <Field label={t("account.language")}>
          <Select value={form.locale} onChange={(e) => setForm({ ...form, locale: e.target.value as Locale })}>
            <option value="fr">Français</option>
            <option value="en">English</option>
          </Select>
        </Field>
        <Checkbox checked={form.marketingOptIn} onChange={(v) => setForm({ ...form, marketingOptIn: v })}>
          {t("account.marketing")}
        </Checkbox>
        <Button type="submit" loading={save.isPending}>
          {t("common.save")}
        </Button>
      </form>
      <form
        className="card space-y-4 p-6"
        onSubmit={(e) => {
          e.preventDefault();
          saveEmail.mutate();
        }}
      >
        <h3 className="text-xl">{t("account.changeEmail")}</h3>
        <Field label={t("auth.email")}>
          <Input type="email" value={emailForm.email} onChange={(e) => setEmailForm({ ...emailForm, email: e.target.value })} required />
        </Field>
        <Field label={t("account.currentPassword")}>
          <Input type="password" autoComplete="current-password" value={emailForm.password} onChange={(e) => setEmailForm({ ...emailForm, password: e.target.value })} required />
        </Field>
        <Button type="submit" variant="outline" loading={saveEmail.isPending}>
          {t("common.save")}
        </Button>
      </form>
      <form
        className="card space-y-4 p-6"
        onSubmit={(e) => {
          e.preventDefault();
          savePw.mutate();
        }}
      >
        <h3 className="text-xl">{t("account.changePassword")}</h3>
        <Field label={t("account.currentPassword")}>
          <Input type="password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} required />
        </Field>
        <Field label={t("auth.newPassword")} hint={t("auth.passwordHint")}>
          <Input type="password" autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} required />
        </Field>
        <Button type="submit" variant="outline" loading={savePw.isPending}>
          {t("common.save")}
        </Button>
      </form>
    </div>
  );
}

export default function Account() {
  const { t, L, lang } = useI18n();
  usePageTitle(t("account.title"));
  const { me, loading } = useAuth();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const tab = (params.get("tab") as Tab) ?? "appointments";
  const { data, isLoading } = useQuery({ queryKey: ["account"], queryFn: () => api.get<Overview>("/account/overview"), enabled: !!me });
  const resend = useMutation({ mutationFn: () => api.post("/auth/resend-verification"), onSuccess: () => toast.success(t("auth.resent")) });
  useEffect(() => {
    qc.invalidateQueries({ queryKey: ["account"] });
  }, [qc]);

  if (loading) return <PageLoader />;
  if (!me) return <Navigate to="/login?next=/account" replace />;
  const now = Date.now();
  const upcoming = (data?.appointments ?? []).filter((a) => +new Date(a.startAt) >= now && ["REQUESTED", "CONFIRMED", "PENDING_PAYMENT"].includes(a.status)).reverse();
  const past = (data?.appointments ?? []).filter((a) => !upcoming.includes(a));

  return (
    <div className="bg-cream">
      <div className="bg-ink text-white">
        <div className="container-page flex flex-col justify-between gap-6 py-12 sm:flex-row sm:items-end">
          <div>
            <p className="eyebrow !text-blush">★ {t("account.title")}</p>
            <h1 className="mt-3 text-5xl font-light">{t("account.hello", { name: me.customer?.fullName.split(" ")[0] ?? "" })}</h1>
            <p className="mt-2 text-white/60">{me.email}</p>
          </div>
          <ButtonLink to="/booking" variant="pink">
            <CalendarPlus className="size-4" /> {t("account.bookNew")}
          </ButtonLink>
        </div>
      </div>
      <div className="container-page py-10">
        {!me.emailVerified && (
          <div className="mb-6 flex flex-col gap-3 rounded-3xl bg-warning/10 p-5 text-sm sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-2 text-warning">
              <MailWarning className="size-5" /> {t("auth.verifyBanner")}
            </p>
            <Button size="sm" variant="outline" onClick={() => resend.mutate()} loading={resend.isPending}>
              {t("auth.resend")}
            </Button>
          </div>
        )}
        <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
          <div className="min-w-0">
            <Tabs
              value={tab}
              onChange={(v) => setParams({ tab: v }, { replace: true })}
              items={[
                { value: "appointments", label: t("account.tabAppointments"), count: data?.appointments.length },
                { value: "payments", label: t("account.tabPayments"), count: data?.payments.length },
                { value: "receipts", label: t("account.tabReceipts"), count: data?.receipts.length },
                { value: "profile", label: t("account.tabProfile") },
              ]}
            />
            <div className="mt-6">
              {isLoading && <PageLoader />}
              {data && tab === "appointments" && (
                <div className="space-y-8">
                  <section>
                    <h2 className="eyebrow mb-3">{t("account.upcoming")}</h2>
                    {upcoming.length ? (
                      <div className="space-y-3">{upcoming.map((a) => <AppointmentRow key={a.id} a={a} />)}</div>
                    ) : (
                      <EmptyState title={t("account.noUpcoming")} action={<ButtonLink to="/booking">{t("account.bookNew")}</ButtonLink>} />
                    )}
                  </section>
                  <section>
                    <h2 className="eyebrow mb-3">{t("account.past")}</h2>
                    {past.length ? <div className="space-y-3">{past.map((a) => <AppointmentRow key={a.id} a={a} />)}</div> : <p className="text-sm text-mauve">{t("account.noPast")}</p>}
                  </section>
                </div>
              )}
              {data && tab === "payments" &&
                (data.payments.length ? (
                  <div className="card divide-y divide-line">
                    {data.payments.map((p) => (
                      <div key={p.id} className="flex flex-wrap items-center gap-3 p-4">
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold">
                            {t(`kind.${p.kind}`)} · {L(p.serviceNameFr, p.serviceNameEn)}
                          </p>
                          <p className="text-xs text-mauve">
                            {p.reference} · {p.methodDescription} {p.paidAt && `· ${t("account.paidOn", { d: dateShort(p.paidAt, lang) })}`}
                          </p>
                        </div>
                        <PaymentBadge status={p.status} />
                        <p className="w-24 text-right font-display text-xl">{money(p.amountCents, lang)}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState title={t("account.noPayments")} />
                ))}
              {data && tab === "receipts" &&
                (data.receipts.length ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {data.receipts.map((p) => (
                      <a key={p.id} href={receiptUrl(p.receiptNumber!)} target="_blank" rel="noreferrer" className="card group flex items-center gap-4 p-5 transition hover:shadow-lift">
                        <span className="flex size-12 items-center justify-center rounded-2xl bg-blush">
                          <Download className="size-5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold">{p.receiptNumber}</p>
                          <p className="truncate text-xs text-mauve">
                            {L(p.serviceNameFr, p.serviceNameEn)} · {p.paidAt && dateShort(p.paidAt, lang)}
                          </p>
                        </div>
                        <p className="font-display text-lg">{money(p.amountCents, lang)}</p>
                      </a>
                    ))}
                  </div>
                ) : (
                  <EmptyState title={t("account.noReceipts")} />
                ))}
              {tab === "profile" && <Profile />}
            </div>
          </div>
          <aside className="space-y-6">
            <LoyaltyCard stamps={data?.loyalty.stamps ?? me.customer?.loyaltyStamps ?? 0} rewards={data?.loyalty.rewards ?? me.customer?.loyaltyRewards ?? 0} />
          </aside>
        </div>
      </div>
    </div>
  );
}
