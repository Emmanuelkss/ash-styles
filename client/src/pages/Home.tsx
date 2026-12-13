import { LoyaltyCardArt } from "../components/brand";
import { motion } from "motion/react";
import { CursorBubble, EASE, Magnetic, Parallax, RevealLetters, RevealWords, ScrollMarquee, SlidingStrips, Stagger } from "../components/motion";
import { ArrowRight, CalendarCheck, Gem, HeartHandshake, Scissors, Sparkles, Star } from "lucide-react";
import { Link } from "react-router-dom";
import { ServiceCard } from "../components/ServiceCard";
import { Faq } from "./Policies";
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
          <h1 className="mt-6 text-[3.2rem] leading-[0.95] font-light sm:text-7xl lg:text-[5.6rem]">
            <RevealLetters text={t("home.heroTitle1")} delay={0.15} />
            <br />
            <RevealLetters text={t("home.heroTitle2")} delay={0.45} className="text-gradient font-normal italic" />
          </h1>
          <p className="mt-7 max-w-xl animate-fade-up text-lg leading-relaxed text-white/75 [animation-delay:160ms]">{t("home.heroText")}</p>
          <div className="mt-10 flex animate-fade-up flex-col gap-3 [animation-delay:240ms] sm:flex-row">
            <Magnetic>
              <ButtonLink to="/booking" variant="pink" size="lg" className="w-full sm:w-auto">
                <CalendarCheck className="size-5" /> {t("home.heroCta")}
              </ButtonLink>
            </Magnetic>
            <Magnetic>
              <ButtonLink to="/services" size="lg" className="btn-fill w-full border border-white/25 bg-white/5 text-white backdrop-blur [--fill:var(--color-white)] hover:text-ink sm:w-auto">
                {t("home.heroCta2")} <ArrowRight className="size-5" />
              </ButtonLink>
            </Magnetic>
          </div>
          <div className="mt-10 flex animate-fade-up items-center gap-3 text-sm text-white/70 [animation-delay:320ms]">
            <span className="flex size-9 items-center justify-center rounded-full bg-white/10">
              <Sparkles className="size-4 text-pink" />
            </span>
            {t("home.heroBadge")}
          </div>
        </div>
        <div className="relative hidden lg:block">
          <motion.div
            initial={{ clipPath: "inset(100% 0% 0% 0% round 2.5rem)" }}
            animate={{ clipPath: "inset(0% 0% 0% 0% round 2.5rem)" }}
            transition={{ duration: 1.3, ease: EASE, delay: 0.3 }}
            className="relative mx-auto aspect-[4/5] w-full max-w-md overflow-hidden rounded-[2.5rem] shadow-lift ring-1 ring-white/10"
          >
            <Parallax offset={50} className="absolute -inset-y-16 inset-x-0">
              <img src="/placeholders/knotless-braids.svg" alt="" className="size-full scale-110 object-cover" />
            </Parallax>
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/90 to-transparent p-7">
              <img src="/brand/logo.png" alt="" className="h-14 w-auto" />
            </div>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: [0, -10, 0] }}
            transition={{ opacity: { delay: 1, duration: 0.6 }, y: { delay: 1, duration: 5, repeat: Infinity, ease: "easeInOut" } }}
            className="absolute top-10 -left-6 rounded-2xl bg-white/95 p-4 text-ink shadow-lift"
          >
            <Stars value={5} size={14} />
            <p className="mt-1 text-sm font-semibold">Knotless · Goddess · Fulani</p>
          </motion.div>
          <motion.span
            className="absolute -right-4 bottom-14"
            initial={{ scale: 0, rotate: -90 }}
            animate={{ scale: 1, rotate: 12 }}
            transition={{ delay: 1.2, type: "spring", stiffness: 160, damping: 10 }}
          >
            <motion.span className="block" animate={{ rotate: 360 }} transition={{ duration: 18, repeat: Infinity, ease: "linear" }}>
              <StarIcon className="size-16 text-pink drop-shadow-xl" />
            </motion.span>
          </motion.span>
        </div>
      </div>
    </section>
  );
}

function StylesMarquee() {
  const { data } = useServices();
  const names = [...new Set((data ?? []).map((s) => s.nameFr.replace(/ \(garçons\)/, "")))].slice(0, 10);
  if (!names.length) return null;
  return (
    <section className="relative -mt-px overflow-hidden bg-ink pb-24 pt-6 text-white" aria-hidden>
      <ScrollMarquee className="font-display text-[3.4rem] leading-none font-light sm:text-[6.5rem]">
        {names.map((n) => (
          <span key={n} className="flex items-center">
            <span className="px-6 sm:px-10">{n}</span>
            <StarIcon className="size-8 text-pink sm:size-12" />
          </span>
        ))}
      </ScrollMarquee>
      <ScrollMarquee baseVelocity={2} className="mt-3 font-display text-[2rem] leading-none text-white/25 italic sm:text-[3.5rem]">
        {names.map((n) => (
          <span key={n} className="px-6 sm:px-10">
            {n} ·
          </span>
        ))}
      </ScrollMarquee>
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
      <CursorBubble label={t("home.view")}>
        {isLoading ? (
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="aspect-[4/6]" />
            ))}
          </div>
        ) : (
          <Stagger className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4 [&>*]:h-full">
            {data?.slice(0, 4).map((s) => <ServiceCard key={s.id} service={s} />)}
          </Stagger>
        )}
      </CursorBubble>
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
            <Parallax offset={60} className="-my-16 h-[calc(100%+8rem)]">
              <img src="/placeholders/goddess-braids.svg" alt="" className="size-full object-cover" loading="lazy" />
            </Parallax>
          </div>
          <div className="absolute -right-4 -bottom-6 rounded-3xl bg-ink p-6 text-white shadow-lift sm:-right-8">
            <p className="font-display text-5xl text-pink">100%</p>
            <p className="mt-1 max-w-[10rem] text-sm text-white/70">{t("home.why2.title")}</p>
          </div>
        </div>
        <div>
          <SectionHeading align="left" eyebrow={t("home.whyEyebrow")} title={t("home.whyTitle")} />
          <Stagger className="mt-10 grid gap-4 sm:grid-cols-2 [&>*:last-child]:sm:col-span-2">
            {items.map(({ icon: Icon, k }) => (
              <div key={k} className="card group h-full p-6 transition duration-500 hover:-translate-y-1 hover:shadow-lift">
                <span className="flex size-11 items-center justify-center rounded-2xl bg-blush text-ink transition duration-500 group-hover:rotate-[-8deg] group-hover:bg-pink">
                  <Icon className="size-5" />
                </span>
                <h3 className="mt-4 font-display text-xl">{t(`home.${k}.title`)}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-mauve">{t(`home.${k}.text`)}</p>
              </div>
            ))}
          </Stagger>
        </div>
      </div>
    </section>
  );
}

function GalleryPreview() {
  const { t, L } = useI18n();
  const { data: s } = useSettings();
  const { data } = useGallery();
  if (!data?.length) return null;
  const imgs = data.length < 8 ? [...data, ...data, ...data].slice(0, 8) : data.slice(0, 12);
  const half = Math.ceil(imgs.length / 2);
  const byUrl = new Map(data.map((g) => [g.url, g]));
  return (
    <section className="overflow-hidden py-24">
      <div className="container-page">
        <SectionHeading eyebrow={t("home.galleryEyebrow")} title={t("home.galleryTitle")} />
      </div>
      <div className="mt-12">
        <SlidingStrips
          top={imgs.slice(0, half).map((g) => g.url)}
          bottom={imgs.slice(half).map((g) => g.url)}
          render={(src) => {
            const g = byUrl.get(src);
            return (
              <Link to="/gallery" className="group relative block h-[200px] w-[300px] overflow-hidden rounded-3xl sm:h-[280px] sm:w-[420px]">
                <img src={src} alt={g ? L(g.altFr, g.altEn) : ""} className="size-full object-cover transition duration-700 group-hover:scale-105" />
                {g && (L(g.captionFr, g.captionEn)) && (
                  <div className="absolute inset-0 flex items-end bg-gradient-to-t from-ink/70 via-transparent to-transparent p-4 opacity-0 transition group-hover:opacity-100">
                    <p className="font-display text-lg text-white">{L(g.captionFr, g.captionEn)}</p>
                  </div>
                )}
              </Link>
            );
          }}
        />
      </div>
      <div className="container-page">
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
        <Stagger className="mt-12 grid gap-5 md:grid-cols-3 [&>*]:h-full">
          {data.reviews.slice(0, data.reviews.length >= 6 ? 6 : Math.min(3, data.reviews.length)).map((r) => (
            <figure key={r.id} className="h-full rounded-3xl bg-white/[0.06] p-7 ring-1 ring-white/10 backdrop-blur transition duration-500 hover:-translate-y-1 hover:bg-white/[0.1]">
              <Stars value={r.rating} size={14} />
              <blockquote className="mt-4 text-[15px] leading-relaxed text-white/85">« {r.comment} »</blockquote>
              <figcaption className="mt-5 flex items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-full bg-pink font-display text-ink">{r.authorName[0]}</span>
                <span className="text-sm font-semibold">{r.authorName}</span>
              </figcaption>
            </figure>
          ))}
        </Stagger>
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
            <motion.div
              className="w-full max-w-lg"
              initial={{ rotate: -12, y: 60, opacity: 0 }}
              whileInView={{ rotate: -3, y: 0, opacity: 1 }}
              whileHover={{ rotate: 0, scale: 1.03 }}
              viewport={{ once: true, margin: "-10%" }}
              transition={{ type: "spring", stiffness: 90, damping: 14 }}
            >
              <LoyaltyCardArt stamps={3} />
            </motion.div>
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
          <h2 className="mx-auto mt-5 max-w-2xl text-4xl sm:text-5xl">
            <RevealWords text={t("home.ctaTitle")} />
          </h2>
          <p className="mx-auto mt-4 max-w-lg text-white/70">{t("home.ctaText")}</p>
          <Magnetic className="mt-9 inline-flex">
            <ButtonLink to="/booking" variant="pink" size="lg">
              <CalendarCheck className="size-5" /> {t("home.heroCta")}
            </ButtonLink>
          </Magnetic>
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
      <StylesMarquee />
      <PromoSection />
      <Featured />
      <Why />
      <GalleryPreview />
      <Reviews />
      <Loyalty />
      <div className="container-page pb-24">
        <Faq />
      </div>
      <FinalCta />
    </div>
  );
}
