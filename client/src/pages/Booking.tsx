import { WhatToBring } from "../components/brand";
import { useMutation, useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { ArrowLeft, ArrowRight, CalendarDays, Check, Clock, CreditCard, Gift, Tag, User } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { SalonAddress } from "../components/SalonAddress";
import { SlotPicker } from "../components/booking/SlotPicker";
import { Badge, Button, Checkbox, ErrorState, Field, Input, PageLoader, ServiceImage, Skeleton, Textarea } from "../components/ui";
import { useI18n } from "../i18n";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { dateLong, duration, money, time } from "../lib/format";
import { startingPrice, useCategories, usePageTitle, useSettings } from "../lib/hooks";
import type { Quote, Service } from "../lib/types";
import { PolicyList } from "./Policies";

type Step = 1 | 2 | 3 | 4;

function Stepper({ step, onJump, maxStep }: { step: Step; onJump: (s: Step) => void; maxStep: Step }) {
  const { t } = useI18n();
  const steps = [t("booking.step1"), t("booking.step2"), t("booking.step3"), t("booking.step4")];
  return (
    <ol className="flex items-center gap-2 sm:gap-3" aria-label="Steps">
      {steps.map((label, i) => {
        const n = (i + 1) as Step;
        const done = n < step;
        const current = n === step;
        return (
          <li key={label} className="flex flex-1 items-center gap-2 sm:gap-3">
            <button
              type="button"
              disabled={n > maxStep}
              onClick={() => onJump(n)}
              className={clsx("flex items-center gap-2 text-left text-sm font-semibold transition disabled:cursor-default", current ? "text-ink" : done ? "text-ink/70 hover:text-ink" : "text-ink/35")}
              aria-current={current ? "step" : undefined}
            >
              <span
                className={clsx(
                  "flex size-8 shrink-0 items-center justify-center rounded-full text-xs transition",
                  current ? "bg-pink text-ink shadow-glow" : done ? "bg-ink text-white" : "bg-white text-ink/40 ring-1 ring-line",
                )}
              >
                {done ? <Check className="size-4" /> : n}
              </span>
              <span className="hidden md:inline">{label}</span>
            </button>
            {i < steps.length - 1 && <span className={clsx("h-px flex-1", done ? "bg-ink" : "bg-line")} />}
          </li>
        );
      })}
    </ol>
  );
}

export default function Booking() {
  const { t, L, lang } = useI18n();
  usePageTitle(t("booking.title"));
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { me } = useAuth();
  const { data: categories, isLoading, isError, refetch } = useCategories();
  const { data: settings } = useSettings();

  const services = useMemo(() => (categories ?? []).flatMap((c) => c.services ?? []), [categories]);
  const [serviceId, setServiceId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [startAt, setStartAt] = useState<string | null>(null);
  const [step, setStep] = useState<Step>(1);
  const [promoInput, setPromoInput] = useState("");
  const [promoCode, setPromoCode] = useState<string | null>(null);
  const [useLoyalty, setUseLoyalty] = useState(false);
  const [form, setForm] = useState({ fullName: "", email: "", phone: "", notes: "", marketingOptIn: false, acceptPolicies: false });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const service: Service | undefined = services.find((s) => s.id === serviceId);
  const optionIds = useMemo(() => Object.values(selected).flat(), [selected]);

  // Preselect from ?service=slug
  useEffect(() => {
    const slug = params.get("service");
    if (!slug || !services.length || serviceId) return;
    const s = services.find((x) => x.slug === slug);
    if (s) chooseService(s);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [services]);

  useEffect(() => {
    if (me?.customer) setForm((f) => ({ ...f, fullName: f.fullName || me.customer!.fullName, phone: f.phone || me.customer!.phone, email: f.email || me.email }));
    else if (me) setForm((f) => ({ ...f, email: f.email || me.email }));
  }, [me]);

  function chooseService(s: Service) {
    setServiceId(s.id);
    setStartAt(null);
    const init: Record<string, string[]> = {};
    for (const g of s.optionGroups) {
      if (g.kind !== "ADDON" && g.required && g.options.length) {
        // Default to the middle size (most common), the owner can reorder options.
        init[g.id] = [g.options[Math.min(1, g.options.length - 1)].id];
      }
    }
    setSelected(init);
    setParams({ service: s.slug }, { replace: true });
    setStep(2);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const quoteQ = useQuery({
    queryKey: ["quote", serviceId, optionIds.join(","), promoCode, useLoyalty, me?.id],
    queryFn: () => api.post<Quote>("/booking/quote", { serviceId: serviceId!, optionIds, promoCode, useLoyaltyReward: useLoyalty }),
    enabled: !!serviceId,
    retry: false,
  });
  useEffect(() => {
    const err = quoteQ.error;
    if (err instanceof ApiError && (err.code === "INVALID_PROMO" || err.code === "PROMO_MINIMUM")) {
      toast.error(err.message);
      setPromoCode(null);
    }
    if (err instanceof ApiError && err.code === "NO_LOYALTY_REWARD") setUseLoyalty(false);
  }, [quoteQ.error]);

  const book = useMutation({
    mutationFn: () =>
      api.post<{ reference: string; status: string; manageToken: string; checkoutUrl?: string; checkoutError?: boolean }>("/booking/bookings", {
        serviceId: serviceId!,
        optionIds,
        startAt: startAt!,
        promoCode,
        useLoyaltyReward: useLoyalty,
        notes: form.notes,
        acceptPolicies: form.acceptPolicies,
        customer: { fullName: form.fullName, email: form.email, phone: form.phone, locale: lang, marketingOptIn: form.marketingOptIn },
      }),
    onSuccess: (res) => {
      if (res.checkoutUrl) {
        toast.message(t("booking.redirecting"));
        window.location.assign(res.checkoutUrl);
        return;
      }
      if (res.checkoutError) toast.warning(t("booking.checkoutFallback"));
      navigate(`/booking/confirmed/${res.reference}?token=${encodeURIComponent(res.manageToken)}`, { replace: true });
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        setErrors(Object.fromEntries(Object.entries(err.fields ?? {}).map(([k, v]) => [k.replace("customer.", ""), v])));
        if (err.code === "SLOT_TAKEN") {
          toast.error(t("booking.slotTaken"));
          setStartAt(null);
          setStep(3);
        } else toast.error(err.message);
      }
    },
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (form.fullName.trim().length < 2) errs.fullName = t("common.required");
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = t("common.required");
    if (form.phone.replace(/\D/g, "").length < 7) errs.phone = t("common.required");
    if (!form.acceptPolicies) errs.acceptPolicies = t("common.required");
    setErrors(errs);
    if (Object.keys(errs).length) return;
    book.mutate();
  }

  const maxStep: Step = !service ? 1 : !startAt ? 3 : 4;
  const quote = quoteQ.data;
  const onlinePay = !!settings?.payments.onlineEnabled;
  const requiredMissing = service?.optionGroups.some((g) => g.required && g.options.length && !(selected[g.id]?.length));

  if (isLoading) return <PageLoader />;
  if (isError)
    return (
      <div className="container-page py-20">
        <ErrorState onRetry={() => refetch()} />
      </div>
    );

  const Summary = (
    <aside className="card overflow-hidden lg:sticky lg:top-28">
      {service ? (
        <>
          <div className="flex gap-4 border-b border-line p-5">
            <ServiceImage src={service.imageUrl} alt="" className="size-20 shrink-0 rounded-2xl" />
            <div className="min-w-0">
              <p className="eyebrow">{t("booking.service")}</p>
              <p className="font-display text-xl leading-tight">{L(service.nameFr, service.nameEn)}</p>
              {quote && quote.options.length > 0 && <p className="mt-1 text-sm text-mauve">{quote.options.map((o) => L(o.nameFr, o.nameEn)).join(" · ")}</p>}
            </div>
          </div>
          <div className="space-y-3 p-5 text-sm">
            <div className="flex items-center gap-3">
              <Clock className="size-4 text-mauve" />
              {quote ? duration(quote.durationMinutes, lang) : <Skeleton className="h-4 w-20" />}
            </div>
            <div className="flex items-start gap-3">
              <CalendarDays className="mt-0.5 size-4 text-mauve" />
              {startAt ? (
                <span>
                  <span className="capitalize">{dateLong(startAt, lang)}</span>
                  <br />
                  <span className="font-semibold">{time(startAt, lang)}</span>
                </span>
              ) : (
                <span className="text-mauve">—</span>
              )}
            </div>
            <SalonAddress compact />
          </div>
          {quote && (
            <div className="space-y-2 border-t border-line bg-cream/60 p-5 text-sm">
              <div className="flex justify-between">
                <span>{t("booking.subtotal")}</span>
                <span>{money(quote.subtotalCents, lang)}</span>
              </div>
              {quote.discountCents > 0 && (
                <div className="flex justify-between text-success">
                  <span>
                    {t("booking.discount")} ({quote.discountLabel})
                  </span>
                  <span>− {money(quote.discountCents, lang)}</span>
                </div>
              )}
              {quote.taxCents > 0 && (
                <div className="flex justify-between">
                  <span>{t("booking.taxes")} (TPS/TVQ)</span>
                  <span>{money(quote.taxCents, lang)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-line pt-2 font-display text-xl">
                <span>{t("booking.total")}</span>
                <span>{money(quote.totalCents, lang)}</span>
              </div>
              <div className="mt-3 rounded-2xl bg-ink p-4 text-white">
                <div className="flex justify-between font-semibold">
                  <span>{t("booking.deposit")}</span>
                  <span className="text-pink">{money(quote.depositCents, lang)}</span>
                </div>
                <div className="mt-1 flex justify-between text-xs text-white/60">
                  <span>{t("booking.balanceLater")}</span>
                  <span>{money(quote.totalCents - quote.depositCents, lang)}</span>
                </div>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="p-6 text-sm text-mauve">{t("booking.chooseService")}</div>
      )}
    </aside>
  );

  return (
    <div className="min-h-screen bg-cream">
      <div className="border-b border-line bg-white">
        <div className="container-page py-6">
          <h1 className="text-3xl sm:text-4xl">{t("booking.title")}</h1>
          <div className="mt-5">
            <Stepper step={step} maxStep={maxStep} onJump={setStep} />
          </div>
        </div>
      </div>

      <div className="container-page grid gap-8 py-8 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0">
          {step === 1 && (
            <div className="animate-fade-up space-y-10">
              <h2 className="text-2xl">{t("booking.chooseService")}</h2>
              {categories
                ?.filter((c) => c.services?.length)
                .map((c) => (
                  <section key={c.id}>
                    <p className="eyebrow mb-3">{L(c.nameFr, c.nameEn)}</p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {c.services!.map((s) => (
                        <button
                          key={s.id}
                          onClick={() => chooseService(s)}
                          className={clsx(
                            "group flex items-center gap-4 rounded-3xl bg-white p-3 text-left ring-1 transition hover:-translate-y-0.5 hover:shadow-soft",
                            serviceId === s.id ? "ring-2 ring-pink" : "ring-line",
                          )}
                        >
                          <ServiceImage src={s.imageUrl} alt="" className="size-20 shrink-0 rounded-2xl" />
                          <div className="min-w-0 flex-1">
                            <p className="font-display text-lg leading-tight">{L(s.nameFr, s.nameEn)}</p>
                            <p className="mt-1 text-sm text-mauve">
                              {s.optionGroups.some((g) => g.kind === "VARIATION") ? `${t("common.from")} ` : ""}
                              <span className="font-semibold text-ink">{money(startingPrice(s), lang)}</span> · {duration(s.durationMinutes, lang)}
                            </p>
                          </div>
                          {s.isNew && <Badge tone="pink">{t("common.new")}</Badge>}
                          <ArrowRight className="mr-2 size-5 text-mauve transition group-hover:translate-x-1 group-hover:text-ink" />
                        </button>
                      ))}
                    </div>
                  </section>
                ))}
            </div>
          )}

          {step === 2 && service && (
            <div className="animate-fade-up space-y-6">
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-2xl">{t("booking.customize")}</h2>
                <button onClick={() => setStep(1)} className="text-sm font-semibold text-mauve underline underline-offset-2 hover:text-ink">
                  {t("booking.changeService")}
                </button>
              </div>
              {service.optionGroups.filter((g) => g.options.length).length === 0 && <p className="rounded-3xl bg-white p-6 text-mauve ring-1 ring-line">{t("booking.noOptions")}</p>}
              {service.optionGroups
                .filter((g) => g.options.length)
                .map((g) => {
                  const multi = g.kind === "ADDON";
                  return (
                    <fieldset key={g.id} className="rounded-3xl bg-white p-5 ring-1 ring-line sm:p-6">
                      <legend className="sr-only">{L(g.nameFr, g.nameEn)}</legend>
                      <p className="font-display text-xl">{L(g.nameFr, g.nameEn)}</p>
                      <p className="mb-4 text-sm text-mauve">{multi ? t("booking.chooseMany") : t("booking.chooseOne")}</p>
                      <div className="grid gap-3 sm:grid-cols-3">
                        {g.options.map((o) => {
                          const on = selected[g.id]?.includes(o.id) ?? false;
                          return (
                            <button
                              type="button"
                              key={o.id}
                              onClick={() =>
                                setSelected((prev) => {
                                  const cur = prev[g.id] ?? [];
                                  if (multi) return { ...prev, [g.id]: on ? cur.filter((x) => x !== o.id) : [...cur, o.id] };
                                  if (on && !g.required) return { ...prev, [g.id]: [] };
                                  return { ...prev, [g.id]: [o.id] };
                                })
                              }
                              className={clsx(
                                "relative rounded-2xl p-4 text-left ring-1 transition",
                                on ? "bg-ink text-white ring-ink shadow-soft" : "bg-cream/50 ring-line hover:ring-ink/40",
                              )}
                              aria-pressed={on}
                            >
                              {on && (
                                <span className="absolute top-3 right-3 flex size-5 items-center justify-center rounded-full bg-pink text-ink">
                                  <Check className="size-3" />
                                </span>
                              )}
                              <p className="font-semibold">{L(o.nameFr, o.nameEn)}</p>
                              <p className={clsx("mt-1 font-display text-2xl", on ? "text-pink" : "")}>
                                {o.priceCents != null ? money(o.priceCents, lang) : o.priceDeltaCents ? `+${money(o.priceDeltaCents, lang)}` : money(service.basePriceCents, lang)}
                              </p>
                              <p className={clsx("text-xs", on ? "text-white/60" : "text-mauve")}>{duration(service.durationMinutes + o.durationDeltaMinutes, lang)}</p>
                            </button>
                          );
                        })}
                      </div>
                    </fieldset>
                  );
                })}
              <WhatToBring slug={service.slug} text={L(service.whatToBringFr, service.whatToBringEn)} compact />
              <div className="flex justify-between">
                <Button variant="outline" onClick={() => setStep(1)}>
                  <ArrowLeft className="size-4" /> {t("common.back")}
                </Button>
                <Button onClick={() => setStep(3)} disabled={requiredMissing}>
                  {t("common.continue")} <ArrowRight className="size-4" />
                </Button>
              </div>
            </div>
          )}

          {step === 3 && service && (
            <div className="animate-fade-up space-y-6">
              <h2 className="text-2xl">{t("booking.pickDate")}</h2>
              <SlotPicker serviceId={service.id} optionIds={optionIds} value={startAt} onChange={setStartAt} />
              <div className="flex justify-between">
                <Button variant="outline" onClick={() => setStep(2)}>
                  <ArrowLeft className="size-4" /> {t("common.back")}
                </Button>
                <Button onClick={() => setStep(4)} disabled={!startAt}>
                  {t("common.continue")} <ArrowRight className="size-4" />
                </Button>
              </div>
            </div>
          )}

          {step === 4 && service && startAt && (
            <form onSubmit={submit} className="animate-fade-up space-y-6" noValidate>
              <div className="rounded-3xl bg-white p-5 ring-1 ring-line sm:p-7">
                <div className="mb-5 flex items-center gap-3">
                  <span className="flex size-10 items-center justify-center rounded-2xl bg-blush">
                    <User className="size-5" />
                  </span>
                  <h2 className="text-2xl">{t("booking.yourInfo")}</h2>
                </div>
                {!me && (
                  <p className="mb-5 rounded-2xl bg-sand/70 p-4 text-sm text-ink/80">
                    {t("booking.loginHint")}{" "}
                    <Link to={`/login?next=${encodeURIComponent(`/booking?service=${service.slug}`)}`} className="font-semibold underline underline-offset-2">
                      {t("nav.login")}
                    </Link>
                  </p>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={t("booking.fullName")} error={errors.fullName} required className="sm:col-span-2">
                    <Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} autoComplete="name" invalid={!!errors.fullName} />
                  </Field>
                  <Field label={t("booking.email")} error={errors.email} required>
                    <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" disabled={!!me} invalid={!!errors.email} />
                  </Field>
                  <Field label={t("booking.phone")} error={errors.phone} required>
                    <Input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} autoComplete="tel" placeholder="(514) 555-0123" invalid={!!errors.phone} />
                  </Field>
                  <Field label={t("booking.notes")} className="sm:col-span-2" hint={t("common.optional")}>
                    <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder={t("booking.notesPlaceholder")} rows={3} maxLength={1000} />
                  </Field>
                </div>
              </div>

              <div className="rounded-3xl bg-white p-5 ring-1 ring-line sm:p-7">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <Field label={t("booking.promo")} className="flex-1">
                    <div className="relative">
                      <Tag className="absolute top-1/2 left-4 size-4 -translate-y-1/2 text-mauve" />
                      <Input value={promoInput} onChange={(e) => setPromoInput(e.target.value.toUpperCase())} className="pl-10 uppercase" disabled={!!promoCode || useLoyalty} />
                    </div>
                  </Field>
                  {promoCode ? (
                    <Button type="button" variant="outline" onClick={() => (setPromoCode(null), setPromoInput(""))}>
                      {t("booking.remove")}
                    </Button>
                  ) : (
                    <Button type="button" variant="outline" disabled={!promoInput || useLoyalty} onClick={() => setPromoCode(promoInput.trim())}>
                      {t("booking.apply")}
                    </Button>
                  )}
                </div>
                {promoCode && quote?.discountLabel && <p className="mt-2 flex items-center gap-1.5 text-sm text-success"><Check className="size-4" /> {t("booking.promoApplied")}</p>}
                {settings?.loyalty.enabled && (me?.customer?.loyaltyRewards ?? 0) > 0 && (
                  <div className="mt-4 flex items-center gap-3 rounded-2xl bg-blush-soft p-4">
                    <Gift className="size-5 text-mauve" />
                    <Checkbox checked={useLoyalty} onChange={(v) => (setUseLoyalty(v), v && setPromoCode(null))}>
                      {t("booking.useLoyalty", { p: settings.loyalty.rewardPercent })}
                    </Checkbox>
                  </div>
                )}
              </div>

              <div className="rounded-3xl bg-white p-5 ring-1 ring-line sm:p-7">
                <div className="mb-4 flex items-center gap-3">
                  <span className="flex size-10 items-center justify-center rounded-2xl bg-blush">
                    <CreditCard className="size-5" />
                  </span>
                  <h2 className="text-2xl">{t("booking.paymentTitle")}</h2>
                </div>
                <p className="rounded-2xl bg-sand/70 p-4 text-sm leading-relaxed text-ink/80">
                  {!onlinePay ? t("booking.paymentSoon") : quote?.payInFull ? t("booking.payInFullOnline") : t("booking.paymentOnline")}
                </p>
                <div className="mt-5 rounded-2xl border border-line p-4">
                  <PolicyList compact />
                </div>
                <div className="mt-5 space-y-3">
                  <Checkbox checked={form.acceptPolicies} onChange={(v) => setForm({ ...form, acceptPolicies: v })}>
                    {t("booking.acceptPolicies")}{" "}
                    <Link to="/policies" target="_blank" className="font-semibold underline underline-offset-2">
                      {t("booking.readPolicies")}
                    </Link>
                  </Checkbox>
                  {errors.acceptPolicies && <p className="text-sm text-danger">{t("booking.acceptPolicies")}</p>}
                  <Checkbox checked={form.marketingOptIn} onChange={(v) => setForm({ ...form, marketingOptIn: v })}>
                    {t("booking.marketing")}
                  </Checkbox>
                </div>
              </div>

              <div className="flex flex-col-reverse justify-between gap-3 sm:flex-row">
                <Button type="button" variant="outline" onClick={() => setStep(3)}>
                  <ArrowLeft className="size-4" /> {t("common.back")}
                </Button>
                <Button type="submit" variant="pink" size="lg" loading={book.isPending}>
                  {book.isPending
                    ? t("booking.booking")
                    : onlinePay && quote && quote.dueNowCents > 0
                      ? t("booking.payAndBook", { amount: money(quote.dueNowCents, lang) })
                      : t("booking.confirmBooking")}
                </Button>
              </div>
            </form>
          )}
        </div>
        <div className="order-first lg:order-none">{step > 1 && Summary}</div>
      </div>
    </div>
  );
}
