import clsx from "clsx";
import { useSearchParams } from "react-router-dom";
import { PageHeader } from "../components/PageHeader";
import { BrandFlyers } from "../components/brand";
import { ServiceCard } from "../components/ServiceCard";
import { EmptyState, ErrorState, Skeleton } from "../components/ui";
import { useI18n } from "../i18n";
import { useCategories, useDepositLabel, usePageTitle, useReveal } from "../lib/hooks";

export default function Services() {
  const { t, L } = useI18n();
  usePageTitle(t("services.title"));
  const deposit = useDepositLabel();
  const { data, isLoading, isError, refetch } = useCategories();
  const [params, setParams] = useSearchParams();
  const active = params.get("category") ?? "all";
  const ref = useReveal<HTMLDivElement>();
  const categories = (data ?? []).filter((c) => c.services?.length);
  const shown = active === "all" ? categories : categories.filter((c) => c.slug === active);

  return (
    <div ref={ref}>
      <PageHeader eyebrow={t("services.eyebrow")} title={t("services.title")} text={deposit ? t("services.text", { deposit }) : undefined} />
      <div className="sticky top-[72px] z-30 border-b border-line bg-cream/90 backdrop-blur-md">
        <div className="container-page flex gap-2 overflow-x-auto py-3">
          {[{ slug: "all", nameFr: t("services.filterAll"), nameEn: t("services.filterAll") }, ...categories].map((c) => (
            <button
              key={c.slug}
              onClick={() => setParams(c.slug === "all" ? {} : { category: c.slug }, { replace: true })}
              className={clsx(
                "h-10 shrink-0 rounded-full px-5 text-sm font-semibold transition",
                active === c.slug ? "bg-ink text-white" : "bg-white text-ink/70 ring-1 ring-line hover:text-ink",
              )}
            >
              {L(c.nameFr, c.nameEn)}
            </button>
          ))}
        </div>
      </div>

      <div className="container-page py-14">
        {isError && <ErrorState onRetry={() => refetch()} />}
        {isLoading && (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="aspect-[4/6]" />
            ))}
          </div>
        )}
        {!isLoading && !isError && shown.length === 0 && <EmptyState title={t("services.empty")} />}
        <div className="space-y-20">
          {shown.map((c) => (
            <section key={c.id} id={c.slug} className="scroll-mt-40">
              <div className="reveal mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  {c.audience && <p className="eyebrow mb-2">{c.audience}</p>}
                  <h2 className="text-4xl">{L(c.nameFr, c.nameEn)}</h2>
                  {(c.descriptionFr || c.descriptionEn) && <p className="mt-2 max-w-2xl text-mauve">{L(c.descriptionFr, c.descriptionEn)}</p>}
                </div>
              </div>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {c.services!.map((s) => (
                  <ServiceCard key={s.id} service={s} />
                ))}
              </div>
            </section>
          ))}
        </div>
        {!isLoading && active === "all" && <BrandFlyers />}
      </div>
    </div>
  );
}
