import { LoyaltyCardArt } from "../components/brand";
import { ArrowRight, CalendarCheck, Gem, HeartHandshake, Scissors, Sparkles, Star } from "lucide-react";
import { Link } from "react-router-dom";
import { ServiceCard } from "../components/ServiceCard";
import { ButtonLink, Instagram, SectionHeading, Skeleton, StarIcon, Stars } from "../components/ui";
import { useI18n } from "../i18n";
import { money } from "../lib/format";
import { useGallery, usePageTitle, usePromotions, useReveal, useReviews, useServices, useSettings } from "../lib/hooks";

function Hero() {
  const { t } = useI18n();
  return (
    <section className="relative isolate overflow-hidden bg-ink text-white">
      <img src="/placeholders/hero.svg" alt="" className="absolute inset-0 -z-20 size-full object-cover opacity-40" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-ink via-ink/85 to-ink/30" />
      <div className="absolute top-1/4 -right-20 -z-10 size-[460px] rounded-full bg-pink/25 blur-[120px]" />
      <div className="container-page grid min-h-[calc(100svh-72px)] items-center gap-10 py-16 lg:grid-cols-[1.15fr_0.85fr] lg:py-24">
        <div>
          <p className="eyebrow animate-fade-up !text-blush">
            <span className="text-pink">★</span> {t("home.heroEyebrow")}
          </p>
          <h1 className="mt-6 animate-fade-up text-[3.2rem] leading-[0.95] font-light [animation-delay:80ms] sm:text-7xl lg:text-[5.6rem]">
            {t("home.heroTitle1")}
            <br />
            <span className="text-gradient font-normal italic">{t("home.heroTitle2")}</span>
          </h1>
          <p className="mt-7 max-w-xl animate-fade-up text-lg leading-relaxed text-white/75 [animation-delay:160ms]">{t("home.heroText")}</p>
          <div className="mt-10 flex animate-fade-up flex-col gap-3 [animation-delay:240ms] sm:flex-row">
            <ButtonLink to="/booking" variant="pink" size="lg">
              <CalendarCheck className="size-5" /> {t("home.heroCta")}
            </ButtonLink>
            <ButtonLink to="/services" size="lg" className="border border-white/25 bg-white/5 text-white backdrop-blur hover:bg-white/15">
              {t("home.heroCta2")} <ArrowRight className="size-5" />
            </ButtonLink>
          </div>
          <div className="mt-10 flex animate-fade-up items-center gap-3 text-sm text-white/70 [animation-delay:320ms]">
            <span className="flex size-9 items-center justify-center rounded-full bg-white/10">
              <Sparkles className="size-4 text-pink" />
            </span>
            {t("home.heroBadge")}
          </div>
        </div>
        <div className="relative hidden lg:block">
          <div className="relative mx-auto aspect-[4/5] w-full max-w-md animate-scale-in overflow-hidden rounded-[2.5rem] shadow-lift ring-1 ring-white/10 [animation-delay:200ms]">
            <img src="/placeholders/knotless-braids.svg" alt="" className="size-full object-cover" />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/90 to-transparent p-7">
              <img src="/brand/logo.png" alt="" className="h-14 w-auto" />
            </div>
          </div>
          <div className="absolute top-10 -left-6 animate-fade-up rounded-2xl bg-white/95 p-4 text-ink shadow-lift [animation-delay:500ms]">
            <Stars value={5} size={14} />
            <p className="mt-1 text-sm font-semibold">Knotless · Goddess · Fulani</p>
          </div>
          <StarIcon className="absolute -right-4 bottom-14 size-16 rotate-12 text-pink drop-shadow-xl" />
        </div>
      </div>
    </section>
  );
}

function PromoSection() {
  const { t, L, lang } = useI18n();
  const { data } = usePromotions();
  if (!data?.length) return null;
  return (
    <section className="container-page -mt-10 relative z-10">
      <div className="grid gap-4 md:grid-cols-2">
        {data.slice(0, 2).map((p) => (
          <Link key={p.id} to="/booking" className="reveal group flex items-center gap-5 rounded-3xl bg-blush p-6 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift">
            <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-ink font-display text-xl text-pink">
              {p.discountType === "PERCENT" ? `${p.discountValue}%` : money(p.discountValue, lang)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-display text-xl">{L(p.titleFr, p.titleEn)}</p>
              <p className="mt-1 text-sm text-ink/70">{L(p.descriptionFr, p.descriptionEn)}</p>
            </div>
            {p.code && (
              <span className="hidden shrink-0 rounded-full border border-dashed border-ink/40 px-3 py-1.5 text-xs font-bold tracking-wider sm:block">
                {t("home.promoCode")} {p.code}
              </span>
            )}
          </Link>
        ))}
      </div>
    </section>
  );
}

function Featured() {
  const { t } = useI18n();
  const { data, isLoading } = useServices(true);
  return (
    <section className="container-page py-24">
      <div className="flex flex-col items-end justify-between gap-6 md:flex-row">
        <SectionHeading align="left" eyebrow={t("home.featuredEyebrow")} title={t("home.featuredTitle")} text={t("home.featuredText")} />
        <ButtonLink to="/services" variant="outline" className="reveal shrink-0">
          {t("common.seeAll")} <ArrowRight className="size-4" />
        </ButtonLink>
      </div>
      <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {isLoading
          ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="aspect-[4/6]" />)
          : data?.slice(0, 4).map((s) => <ServiceCard key={s.id} service={s} />)}
      </div>
    </section>
  );
}

function Why() {
  const { t } = useI18n();
  const items = [
    { icon: Scissors, k: "why1" },
    { icon: Gem, k: "why2" },
    { icon: HeartHandshake, k: "why3" },
    { icon: Star, k: "why4" },
    { icon: CalendarCheck, k: "why5" },
  ] as const;
  return (
    <section className="bg-sand/70 py-24">
      <div className="container-page grid gap-14 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
        <div className="reveal relative">
          <div className="aspect-[4/5] overflow-hidden rounded-[2.5rem] shadow-lift">
            <img src="/placeholders/goddess-braids.svg" alt="" className="size-full object-cover" loading="lazy" />
          </div>
          <div className="absolute -right-4 -bottom-6 rounded-3xl bg-ink p-6 text-white shadow-lift sm:-right-8">
            <p className="font-display text-5xl text-pink">100%</p>
            <p className="mt-1 max-w-[10rem] text-sm text-white/70">{t("home.why2.title")}</p>
          </div>
        </div>
        <div>
          <SectionHeading align="left" eyebrow={t("home.whyEyebrow")} title={t("home.whyTitle")} />
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {items.map(({ icon: Icon, k }, i) => (
              <div key={k} className={`reveal card p-6 ${i === 4 ? "sm:col-span-2" : ""}`} style={{ transitionDelay: `${i * 60}ms` }}>
                <span className="flex size-11 items-center justify-center rounded-2xl bg-blush text-ink">
                  <Icon className="size-5" />
                </span>
                <h3 className="mt-4 font-display text-xl">{t(`home.${k}.title`)}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-mauve">{t(`home.${k}.text`)}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function GalleryPreview() {
  const { t, L } = useI18n();
  const { data: s } = useSettings();
  const { data } = useGallery(undefined, true);
  if (!data?.length) return null;
  // 5 images: one large tile + four small ones. Fewer: equal tall tiles (no gaps).
  const imgs = data.length >= 5 ? data.slice(0, 5) : data.length >= 4 ? data.slice(0, 4) : data.slice(0, data.length >= 3 ? 3 : 2);
  const bento = imgs.length === 5;
  return (
    <section className="container-page py-24">
      <SectionHeading eyebrow={t("home.galleryEyebrow")} title={t("home.galleryTitle")} />
      <div className={`mt-12 grid auto-rows-[180px] grid-cols-2 gap-3 sm:auto-rows-[220px] ${bento ? "md:grid-cols-4" : imgs.length === 3 ? "md:grid-cols-3" : "md:grid-cols-4"}`}>
        {imgs.map((img, i) => (
          <Link
            key={img.id}
            to="/gallery"
            className={`group reveal relative overflow-hidden rounded-3xl ${bento && i === 0 ? "row-span-2 md:col-span-2" : !bento ? "row-span-2" : ""}`}
          >
            <img src={img.url} alt={L(img.altFr, img.altEn)} loading="lazy" className="size-full object-cover transition duration-700 group-hover:scale-105" />
            <div className="absolute inset-0 flex items-end bg-gradient-to-t from-ink/70 via-transparent to-transparent p-4 opacity-0 transition group-hover:opacity-100">
              <p className="font-display text-lg text-white">{L(img.captionFr, img.captionEn)}</p>
            </div>
          </Link>
        ))}
      </div>
      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <ButtonLink to="/gallery" variant="primary">
          {t("common.seeAll")} <ArrowRight className="size-4" />
        </ButtonLink>
        {s?.social.instagram && (
          <a href={s.social.instagram} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full border border-ink/15 px-6 font-semibold hover:bg-white">
            <Instagram className="size-4" /> {t("gallery.follow")}
          </a>
        )}
      </div>
    </section>
  );
}

function Reviews() {
  const { t } = useI18n();
  const { data } = useReviews();
  if (!data?.reviews.length) return null;
  return (
    <section className="relative overflow-hidden bg-ink py-24 text-white">
      <div className="absolute -top-32 -left-32 size-96 rounded-full bg-pink/15 blur-3xl" />
      <div className="container-page relative">
        <SectionHeading light eyebrow={t("home.reviewsEyebrow")} title={t("home.reviewsTitle")} />
        <div className="reveal mt-6 flex items-center justify-center gap-3 text-sm text-white/70">
          <Stars value={Math.round(data.average)} />
          <span className="font-semibold text-white">{data.average.toFixed(1)}</span>
          <span>· {t("home.reviewsCount", { n: data.count })}</span>
        </div>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {data.reviews.slice(0, data.reviews.length >= 6 ? 6 : Math.min(3, data.reviews.length)).map((r, i) => (
            <figure key={r.id} className="reveal rounded-3xl bg-white/[0.06] p-7 ring-1 ring-white/10 backdrop-blur" style={{ transitionDelay: `${(i % 3) * 80}ms` }}>
              <Stars value={r.rating} size={14} />
              <blockquote className="mt-4 text-[15px] leading-relaxed text-white/85">« {r.comment} »</blockquote>
              <figcaption className="mt-5 flex items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-full bg-pink font-display text-ink">{r.authorName[0]}</span>
                <span className="text-sm font-semibold">{r.authorName}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

function Loyalty() {
  const { t } = useI18n();
  const { data: s } = useSettings();
  if (!s?.loyalty.enabled) return null;
  const n = s.loyalty.stampsRequired;
  return (
    <section className="container-page py-24">
      <div className="reveal grid overflow-hidden rounded-[2.5rem] bg-mauve text-white shadow-lift lg:grid-cols-2">
        <div className="p-10 sm:p-14">
          <p className="eyebrow !text-blush">★ {t("home.loyaltyEyebrow")}</p>
          <h2 className="mt-4 text-4xl sm:text-5xl">{t("home.loyaltyTitle").replace("5", String(n)).replace("50", String(s.loyalty.rewardPercent))}</h2>
          <p className="mt-5 max-w-md leading-relaxed text-white/80">{t("home.loyaltyText", { p: s.loyalty.rewardPercent })}</p>
          <ButtonLink to="/register" variant="light" className="mt-8">
            {t("home.loyaltyCta")}
          </ButtonLink>
        </div>
        <div className="flex items-center justify-center bg-blush p-10 sm:p-14">
          {n === 5 ? (
            <LoyaltyCardArt stamps={3} className="w-full max-w-lg -rotate-2 transition duration-500 hover:rotate-0" />
          ) : (
            <div className="w-full max-w-sm rounded-3xl bg-[#f7d5d4] p-6 shadow-lift ring-8 ring-mauve/90">
              <p className="text-center font-display text-3xl text-mauve italic">Loyalty Card</p>
              <div className="mt-6 grid grid-cols-3 gap-3">
                {Array.from({ length: n }).map((_, i) => (
                  <div key={i} className="flex aspect-square items-center justify-center rounded-full bg-white shadow-soft">
                    <StarIcon className={`size-7 ${i < 3 ? "text-pink" : "text-mauve/25"}`} />
                  </div>
                ))}
                <div className="flex aspect-square items-center justify-center rounded-full bg-ink font-display text-xl text-pink shadow-soft">{s.loyalty.rewardPercent}%</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function FinalCta() {
  const { t } = useI18n();
  return (
    <section className="container-page pb-24">
      <div className="reveal relative overflow-hidden rounded-[2.5rem] bg-ink px-8 py-16 text-center text-white sm:px-16">
        <img src="/placeholders/about.svg" alt="" className="absolute inset-0 size-full object-cover opacity-25" />
        <div className="relative">
          <StarIcon className="mx-auto size-10 text-pink" />
          <h2 className="mx-auto mt-5 max-w-2xl text-4xl sm:text-5xl">{t("home.ctaTitle")}</h2>
          <p className="mx-auto mt-4 max-w-lg text-white/70">{t("home.ctaText")}</p>
          <ButtonLink to="/booking" variant="pink" size="lg" className="mt-9">
            <CalendarCheck className="size-5" /> {t("home.heroCta")}
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  usePageTitle("");
  const ref = useReveal<HTMLDivElement>();
  return (
    <div ref={ref}>
      <Hero />
      <PromoSection />
      <Featured />
      <Why />
      <GalleryPreview />
      <Reviews />
      <Loyalty />
      <FinalCta />
    </div>
  );
}
