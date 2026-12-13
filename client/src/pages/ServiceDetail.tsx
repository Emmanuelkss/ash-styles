import { CalendarCheck, Clock, Info, PackageOpen } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ServiceCard } from "../components/ServiceCard";
import { ButtonLink, EmptyState, PageLoader, ServiceImage } from "../components/ui";
import { useI18n } from "../i18n";
import { api } from "../lib/api";
import { duration, money } from "../lib/format";
import { useDepositLabel, usePageTitle, useReveal, useServices, useSettings } from "../lib/hooks";
import type { Service } from "../lib/types";

export default function ServiceDetail() {
  const { slug } = useParams();
  const { t, L, lang } = useI18n();
  const { data: service, isLoading, isError } = useQuery({ queryKey: ["service", slug], queryFn: () => api.get<Service>(`/services/${slug}`) });
  const { data: all } = useServices();
  const { data: settings } = useSettings();
  const deposit = useDepositLabel();
  const ref = useReveal<HTMLDivElement>();
  usePageTitle(service ? L(service.nameFr, service.nameEn) : t("nav.services"));

  if (isLoading) return <PageLoader />;
  if (isError || !service)
    return (
      <div className="container-page py-24">
        <EmptyState title={t("services.notFound")} action={<ButtonLink to="/services">{t("nav.services")}</ButtonLink>} />
      </div>
    );

  const related = (all ?? []).filter((s) => s.categoryId === service.categoryId && s.id !== service.id).slice(0, 4);
  const bring = L(service.whatToBringFr, service.whatToBringEn);

  return (
    <div ref={ref}>
      <div className="container-page py-10 sm:py-16">
        <nav className="mb-8 text-sm text-mauve" aria-label="Breadcrumb">
          <Link to="/services" className="hover:text-ink">
            {t("nav.services")}
          </Link>
          {service.category && (
            <>
              {" / "}
              <Link to={`/services?category=${service.category.slug}`} className="hover:text-ink">
                {L(service.category.nameFr, service.category.nameEn)}
              </Link>
            </>
          )}
        </nav>
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="animate-fade-up">
            <ServiceImage src={service.imageUrl} alt={L(service.nameFr, service.nameEn)} className="aspect-[4/5] rounded-[2.5rem] shadow-lift" />
          </div>
          <div className="animate-fade-up [animation-delay:100ms] lg:py-6">
            {service.isNew && <span className="mb-4 inline-block rounded-full bg-pink px-3 py-1 text-xs font-bold">★ {t("common.new")}</span>}
            <h1 className="text-5xl leading-tight sm:text-6xl">{L(service.nameFr, service.nameEn)}</h1>
            <p className="mt-5 text-lg leading-relaxed text-mauve">{L(service.descriptionFr, service.descriptionEn)}</p>

            <div className="mt-8 grid grid-cols-2 gap-3">
              <div className="card p-5">
                <p className="eyebrow">{t("common.price")}</p>
                <p className="mt-1 font-display text-3xl">{money(service.basePriceCents, lang, settings?.currency)}</p>
              </div>
              <div className="card p-5">
                <p className="eyebrow">{t("services.estimated")}</p>
                <p className="mt-1 flex items-center gap-2 font-display text-3xl">
                  <Clock className="size-5 text-pink" /> {duration(service.durationMinutes, lang)}
                </p>
              </div>
            </div>

            {service.optionGroups.map((g) => (
              <div key={g.id} className="mt-8">
                <h2 className="eyebrow mb-3">{L(g.nameFr, g.nameEn)}</h2>
                <div className="divide-y divide-line overflow-hidden rounded-3xl bg-white ring-1 ring-line">
                  {g.options.map((o) => (
                    <div key={o.id} className="flex items-center justify-between gap-4 px-5 py-4">
                      <div>
                        <p className="font-semibold">{L(o.nameFr, o.nameEn)}</p>
                        <p className="text-xs text-mauve">{duration(service.durationMinutes + o.durationDeltaMinutes, lang)}</p>
                      </div>
                      <p className="font-display text-xl">
                        {o.priceCents != null ? money(o.priceCents, lang) : o.priceDeltaCents ? `+ ${money(o.priceDeltaCents, lang)}` : "—"}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ))}

            {bring && (
              <div className="mt-8 flex gap-4 rounded-3xl bg-blush-soft p-5">
                <PackageOpen className="mt-0.5 size-5 shrink-0 text-mauve" />
                <div>
                  <p className="font-semibold">{t("services.whatToBring")}</p>
                  <p className="mt-1 text-sm leading-relaxed text-ink/75">{bring}</p>
                </div>
              </div>
            )}

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <ButtonLink to={`/booking?service=${service.slug}`} variant="pink" size="lg" className="flex-1">
                <CalendarCheck className="size-5" /> {t("services.bookThis")}
              </ButtonLink>
            </div>
            {deposit && (
              <p className="mt-4 flex items-center gap-2 text-sm text-mauve">
                <Info className="size-4" /> {t("policies.depositText", { deposit })}{" "}
                <Link to="/policies" className="font-semibold text-ink underline underline-offset-2">
                  {t("nav.policies")}
                </Link>
              </p>
            )}
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="container-page pb-24">
          <h2 className="reveal mb-8 text-3xl">{t("services.related")}</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((s) => (
              <ServiceCard key={s.id} service={s} compact />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
