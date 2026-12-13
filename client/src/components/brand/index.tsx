import { PackageOpen } from "lucide-react";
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
