import { Clock, CreditCard, Info, Timer } from "lucide-react";
import { Flyer } from "../components/brand";
import { PageHeader } from "../components/PageHeader";
import { ButtonLink, SectionHeading } from "../components/ui";
import { Accordion } from "../components/ui/primitives";
import { useI18n } from "../i18n";
import { money } from "../lib/format";
import { useDepositLabel, usePageTitle, useSettings } from "../lib/hooks";

export function PolicyList({ compact }: { compact?: boolean }) {
  const { t, L, lang } = useI18n();
  const { data: s } = useSettings();
  const deposit = useDepositLabel();
  if (!s) return null;
  const extra = L(s.policyFr, s.policyEn).split("\n").filter(Boolean);
  const blocks = [
    {
      icon: CreditCard,
      title: t("policies.deposit"),
      lines: [t("policies.depositText", { deposit }), !s.payments.depositRefundable && t("policies.depositNonRefundable"), t("policies.depositDeducted")].filter(Boolean) as string[],
    },
    { icon: Clock, title: t("policies.cancellation"), lines: [t("policies.cancellationText", { hours: s.payments.cancellationHours })] },
    {
      icon: Timer,
      title: t("policies.late"),
      lines: s.payments.lateFeeTiers.map((tier) => t("policies.lateTier", { minutes: tier.minutes, fee: money(tier.feeCents, lang, s.currency) })),
    },
    ...(extra.length ? [{ icon: Info, title: t("policies.other"), lines: extra }] : []),
  ].filter((b) => b.lines.length);
  return (
    <div className={compact ? "space-y-4" : "grid gap-5 md:grid-cols-2"}>
      {blocks.map(({ icon: Icon, title, lines }) => (
        <div key={title} className={compact ? "flex gap-3" : "card p-7"}>
          <span className={compact ? "mt-0.5 text-pink-deep" : "mb-4 flex size-12 items-center justify-center rounded-2xl bg-blush text-ink"}>
            <Icon className="size-5" />
          </span>
          <div>
            <h3 className={compact ? "text-sm font-semibold" : "font-display text-2xl"}>{title}</h3>
            <ul className={compact ? "mt-1 space-y-0.5 text-sm text-ink/70" : "mt-3 space-y-2 text-ink/75"}>
              {lines.map((l) => (
                <li key={l} className="flex gap-2">
                  <span className="text-pink">★</span>
                  {l}
                </li>
              ))}
            </ul>
          </div>
        </div>
      ))}
    </div>
  );
}

export function Faq() {
  const { t, lang } = useI18n();
  const { data: s } = useSettings();
  const deposit = useDepositLabel();
  if (!s) return null;
  const tiers = s.payments.lateFeeTiers.map((x) => t("policies.lateTier", { minutes: x.minutes, fee: money(x.feeCents, lang, s.currency) })).join(" ");
  const items = [
    { q: t("faq.q1"), a: t("faq.a1", { deposit }) },
    { q: t("faq.q2"), a: t("faq.a2") },
    { q: t("faq.q3"), a: t("faq.a3") },
    { q: t("faq.q4"), a: t("faq.a4", { hours: s.payments.cancellationHours }) },
    { q: t("faq.q5"), a: tiers },
    { q: t("faq.q6"), a: t("faq.a6", { n: s.loyalty.stampsRequired, p: s.loyalty.rewardPercent }) },
    { q: t("faq.q7"), a: t("faq.a7") },
  ];
  return (
    <section className="mx-auto mt-20 max-w-3xl first:mt-0">
      <SectionHeading eyebrow={t("faq.eyebrow")} title={t("faq.title")} />
      <Accordion items={items} className="mt-10" />
    </section>
  );
}

export default function Policies() {
  const { t } = useI18n();
  usePageTitle(t("policies.title"));
  return (
    <div>
      <PageHeader eyebrow={t("nav.policies")} title={t("policies.title")} text={t("policies.text")} />
      <div className="container-page py-16">
        <div className="grid items-start gap-8 lg:grid-cols-[1fr_360px]">
          <PolicyList />
          <Flyer src="/brand/policies.jpg" alt={t("policies.title")} className="lg:sticky lg:top-28" />
        </div>
        <Faq />
        <div className="mt-12 text-center">
          <ButtonLink to="/booking" variant="pink" size="lg">
            {t("nav.book")}
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
