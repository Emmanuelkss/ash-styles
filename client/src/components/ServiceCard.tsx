import { ArrowUpRight, Clock } from "lucide-react";
import { Link } from "react-router-dom";
import { useI18n } from "../i18n";
import { duration, money } from "../lib/format";
import { hasRange, shortestDuration, startingPrice } from "../lib/hooks";
import type { Service } from "../lib/types";
import { Badge, ServiceImage, buttonClass } from "./ui";

export function ServiceCard({ service, compact }: { service: Service; compact?: boolean }) {
  const { t, L, lang } = useI18n();
  const sizes = service.optionGroups.find((g) => g.kind === "VARIATION")?.options ?? [];
  return (
    <article data-cursor className="group card flex h-full flex-col overflow-hidden transition duration-500 hover:-translate-y-1.5 hover:shadow-lift">
      <Link to={`/services/${service.slug}`} className="relative block overflow-hidden" aria-label={L(service.nameFr, service.nameEn)}>
        <ServiceImage src={service.imageUrl} alt={L(service.nameFr, service.nameEn)} className={`${compact ? "aspect-[4/4]" : "aspect-[4/5]"} transition duration-[1.2s] ease-out group-hover:scale-[1.06]`} />
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-ink/70 to-transparent" />
        <div className="absolute top-4 left-4 flex gap-2">{service.isNew && <Badge tone="pink">★ {t("common.new")}</Badge>}</div>
        <div className="absolute right-4 bottom-4 left-4 flex items-end justify-between text-white">
          <div>
            <p className="text-xs font-medium tracking-wider text-blush/90 uppercase">{hasRange(service) ? t("common.from") : t("common.price")}</p>
            <p className="font-display text-3xl">{money(startingPrice(service), lang)}</p>
          </div>
          <span className="flex size-11 items-center justify-center rounded-full bg-white/15 backdrop-blur transition duration-500 group-hover:rotate-45 group-hover:bg-pink group-hover:text-ink">
            <ArrowUpRight className="size-5" />
          </span>
        </div>
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-display text-2xl leading-tight">
          <Link to={`/services/${service.slug}`} className="hover:text-mauve">
            {L(service.nameFr, service.nameEn)}
          </Link>
        </h3>
        {!compact && <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-mauve">{L(service.descriptionFr, service.descriptionEn)}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-ink/70">
          <span className="inline-flex items-center gap-1 rounded-full bg-sand px-2.5 py-1">
            <Clock className="size-3.5" /> {duration(shortestDuration(service), lang)}
            {hasRange(service) ? "+" : ""}
          </span>
          {sizes.map((o) => (
            <span key={o.id} className="rounded-full bg-blush-soft px-2.5 py-1">
              {L(o.nameFr, o.nameEn)} {o.priceCents != null && `· ${money(o.priceCents, lang)}`}
            </span>
          ))}
        </div>
        <div className="mt-auto pt-5">
          <Link data-cta to={`/booking?service=${service.slug}`} className={buttonClass("primary", "sm", "w-full")}>
            {t("common.bookNow")}
          </Link>
        </div>
      </div>
    </article>
  );
}
