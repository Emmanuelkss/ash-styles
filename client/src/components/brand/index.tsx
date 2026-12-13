import { CalendarCheck, Maximize2, PackageOpen } from "lucide-react";
import { Link } from "react-router-dom";
import { useState } from "react";
import { useI18n } from "../../i18n";
import { Modal } from "../ui";

/** Hair products to bring, cropped from Ash's "What you need" flyer. */
const HAIR: Record<string, { src: string; label: string }[]> = {
  "knotless-braids": [{ src: "/brand/hair/xpression-1.jpg", label: "X-Pression pre-stretched" }],
  "alicia-keys-braids": [{ src: "/brand/hair/xpression-1.jpg", label: "X-Pression pre-stretched" }],
  "fulani-braids": [{ src: "/brand/hair/xpression-1.jpg", label: "X-Pression pre-stretched" }],
  "french-braids": [{ src: "/brand/hair/xpression-1.jpg", label: "X-Pression pre-stretched" }],
  "goddess-braids": [
    { src: "/brand/hair/xpression-2.jpg", label: "X-Pression pre-stretched" },
    { src: "/brand/hair/goddess-curly.jpg", label: "Curly / wavy hair" },
  ],
  "island-twists": [
    { src: "/brand/hair/xpression-2.jpg", label: "X-Pression pre-stretched" },
    { src: "/brand/hair/goddess-curly.jpg", label: "Curly / wavy hair" },
  ],
  "soft-locs": [
    { src: "/brand/hair/soft-locs-strands.jpg", label: "Soft locs" },
    { src: "/brand/hair/soft-locs-pack.jpg", label: "Soft locs (pack)" },
  ],
  "jayda-wayda-braids": [{ src: "/brand/hair/jayda-wayda.jpg", label: "Kinky curly bundles" }],
  "sew-in": [{ src: "/brand/hair/sew-in.jpg", label: "Straight bundles" }],
};

export const hairFor = (slug: string) => HAIR[slug] ?? [];

export function WhatToBring({ slug, text, compact = false }: { slug: string; text?: string | null; compact?: boolean }) {
  const { t } = useI18n();
  const imgs = hairFor(slug);
  const [zoom, setZoom] = useState<string | null>(null);
  if (!text && imgs.length === 0) return null;
  return (
    <div className={`rounded-3xl bg-blush-soft ${compact ? "p-5 text-sm" : "p-5"}`}>
      <div className="flex gap-4">
        <PackageOpen className="mt-0.5 size-5 shrink-0 text-mauve" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{t("services.whatToBring")}</p>
          {text && <p className="mt-1 text-sm leading-relaxed text-ink/75">{text}</p>}
          {imgs.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-3">
              {imgs.map((h) => (
                <button key={h.src} type="button" onClick={() => setZoom(h.src)} className="group overflow-hidden rounded-2xl bg-black ring-1 ring-ink/10 transition hover:ring-pink" title={h.label}>
                  <img src={h.src} alt={h.label} loading="lazy" className="h-40 w-auto object-contain transition group-hover:scale-105" />
                </button>
              ))}
              <a href="/brand/what-you-need.jpg" target="_blank" rel="noreferrer" className="self-end text-xs font-semibold text-mauve underline hover:text-ink">
                {t("brand.whatYouNeedFull")}
              </a>
            </div>
          )}
        </div>
      </div>
      <Modal open={!!zoom} onClose={() => setZoom(null)} size="sm">
        {zoom && <img src={zoom} alt="" className="mx-auto max-h-[70vh] w-auto rounded-2xl bg-black" />}
      </Modal>
    </div>
  );
}

/** Ash's loyalty card artwork with live stamps drawn over the five heart circles. */
export function LoyaltyCardArt({ stamps = 0, required = 5, className = "" }: { stamps?: number; required?: number; className?: string }) {
  // Circle centres measured on the 1050x600 artwork.
  const xs = [152, 300, 448, 596, 744];
  const shown = Math.min(stamps, required, 5);
  return (
    <div className={`relative overflow-hidden rounded-[1.75rem] shadow-lift ${className}`}>
      <img src="/brand/loyalty-card.jpg" alt="Ash Styles loyalty card: 5 stamps = 50% off" className="block w-full" width={1050} height={600} />
      {xs.slice(0, shown).map((x, i) => (
        <span
          key={i}
          className="absolute flex items-center justify-center rounded-full bg-pink text-white shadow-soft ring-4 ring-white"
          style={{ left: `${(x / 1050) * 100}%`, top: `${(405 / 600) * 100}%`, width: "11.4%", aspectRatio: "1", transform: "translate(-50%,-50%)" }}
        >
          <svg viewBox="0 0 24 24" className="w-1/2 fill-current" aria-hidden><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7.1L12 17.3 5.8 21l1.6-7.1L2 9.2l7.1-.6z" /></svg>
        </span>
      ))}
    </div>
  );
}

/** One of Ash's square flyers, enlargeable. */
export function Flyer({ src, alt, className = "" }: { src: string; alt: string; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`group block overflow-hidden rounded-[2rem] bg-black shadow-lift ring-1 ring-ink/10 ${className}`}>
        <img src={src} alt={alt} loading="lazy" width={500} height={500} className="block w-full transition duration-700 group-hover:scale-[1.03]" />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} size="lg">
        <img src={src} alt={alt} className="mx-auto w-full max-w-[640px] rounded-2xl" />
      </Modal>
    </>
  );
}

export function BrandFlyers() {
  const { t } = useI18n();
  return (
    <section className="reveal mt-24 grid items-center gap-10 rounded-[2.5rem] bg-ink p-8 text-white sm:p-12 lg:grid-cols-[0.8fr_1.2fr]">
      <div>
        <p className="eyebrow !text-pink">★ {t("brand.priceListEyebrow")}</p>
        <h2 className="mt-3 text-4xl">{t("brand.priceListTitle")}</h2>
        <p className="mt-4 max-w-md leading-relaxed text-white/70">{t("brand.priceListText")}</p>
        <p className="mt-6 font-display text-2xl">{t("brand.whatYouNeedTitle")}</p>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-white/70">{t("brand.whatYouNeedText")}</p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Flyer src="/brand/price-list.jpg" alt={t("brand.priceListTitle")} />
        <Flyer src="/brand/what-you-need.jpg" alt={t("brand.whatYouNeedTitle")} />
      </div>
    </section>
  );
}

/** Services page hero: Ash's price list flyer front and centre. */
export function PriceHero({ deposit }: { deposit?: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <section className="relative overflow-hidden bg-ink text-white">
      <img src="/placeholders/hero.svg" alt="" className="absolute inset-0 size-full object-cover opacity-15" />
      <div className="absolute -top-32 right-[8%] size-[28rem] rounded-full bg-pink/25 blur-3xl" />
      <div className="absolute -bottom-40 left-[-5%] size-96 rounded-full bg-mauve/30 blur-3xl" />
      <div className="container-page relative grid items-center gap-12 py-14 sm:py-20 lg:grid-cols-[1fr_1.05fr]">
        <div>
          <p className="eyebrow animate-fade-up !text-blush">
            <span className="text-pink">★</span> {t("brand.priceListEyebrow")}
          </p>
          <h1 className="mt-4 animate-fade-up text-5xl font-light [animation-delay:60ms] sm:text-6xl xl:text-7xl">
            {t("brand.heroTitleA")} <span className="text-gradient whitespace-nowrap italic">{t("brand.heroTitleB")}</span>
          </h1>
          <p className="mt-5 max-w-xl animate-fade-up text-lg leading-relaxed text-white/70 [animation-delay:120ms]">{t("brand.heroText")}</p>
          {deposit && (
            <p className="mt-6 inline-flex animate-fade-up items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm text-blush ring-1 ring-white/15 [animation-delay:160ms]">
              ★ {t("services.text", { deposit })}
            </p>
          )}
          <div className="mt-8 flex animate-fade-up flex-wrap gap-3 [animation-delay:200ms]">
            <Link to="/booking" className="inline-flex h-12 items-center gap-2 rounded-full bg-pink px-6 font-semibold text-ink shadow-glow transition hover:bg-pink-deep hover:text-white">
              <CalendarCheck className="size-5" /> {t("brand.heroBook")}
            </Link>
            <button type="button" onClick={() => setOpen("/brand/price-list.jpg")} className="inline-flex h-12 items-center gap-2 rounded-full px-6 font-semibold ring-1 ring-white/25 transition hover:bg-white/10">
              <Maximize2 className="size-4" /> {t("brand.heroSeeList")}
            </button>
            <button type="button" onClick={() => setOpen("/brand/what-you-need.jpg")} className="inline-flex h-12 items-center gap-2 rounded-full px-6 font-semibold text-blush transition hover:bg-white/10">
              <PackageOpen className="size-4" /> {t("brand.whatYouNeedTitle")}
            </button>
          </div>
        </div>
        <div className="relative mx-auto w-full max-w-xl animate-fade-up [animation-delay:150ms]">
          <button
            type="button"
            onClick={() => setOpen("/brand/what-you-need.jpg")}
            className="absolute -right-2 top-10 hidden w-[58%] rotate-6 overflow-hidden rounded-[1.75rem] opacity-90 shadow-lift ring-1 ring-white/10 transition duration-500 hover:rotate-3 hover:opacity-100 sm:block"
            aria-label={t("brand.whatYouNeedTitle")}
          >
            <img src="/brand/what-you-need.jpg" alt="" width={500} height={500} className="block w-full" />
          </button>
          <button
            type="button"
            onClick={() => setOpen("/brand/price-list.jpg")}
            className="group relative block w-full overflow-hidden rounded-[2rem] shadow-[0_30px_80px_-20px_rgba(241,136,167,0.55)] ring-2 ring-pink/40 transition duration-500 hover:-translate-y-1 sm:w-[82%] sm:-rotate-3 sm:hover:rotate-0"
            aria-label={t("brand.heroSeeList")}
          >
            <img src="/brand/price-list.jpg" alt={t("brand.priceListTitle")} width={500} height={500} className="block w-full" />
            <span className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-1.5 text-xs font-semibold text-white opacity-0 backdrop-blur transition group-hover:opacity-100">
              <Maximize2 className="size-3.5" /> {t("brand.heroSeeList")}
            </span>
          </button>
        </div>
      </div>
      <Modal open={!!open} onClose={() => setOpen(null)} size="lg">
        {open && <img src={open} alt="" className="mx-auto w-full max-w-[640px] rounded-2xl" />}
      </Modal>
    </section>
  );
}
