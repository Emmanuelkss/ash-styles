import clsx from "clsx";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "../components/PageHeader";
import { ButtonLink, EmptyState, ErrorState, Instagram, Skeleton } from "../components/ui";
import { useI18n } from "../i18n";
import { useCategories, useGallery, usePageTitle, useSettings } from "../lib/hooks";
import type { GalleryImage } from "../lib/types";

function Lightbox({ images, index, onClose, onMove }: { images: GalleryImage[]; index: number; onClose: () => void; onMove: (i: number) => void }) {
  const { t, L } = useI18n();
  const img = images[index];
  const prev = useCallback(() => onMove((index - 1 + images.length) % images.length), [index, images.length, onMove]);
  const next = useCallback(() => onMove((index + 1) % images.length), [index, images.length, onMove]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") prev();
      if (e.key === "ArrowRight") next();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose, prev, next]);
  // Sample photos are named after their style (e.g. /photos/knotless-braids.jpg): link straight to booking it.
  const slug = img.url.match(/\/photos\/((?!gallery-)[\w-]+)\.jpg$/)?.[1];
  return (
    <div className="fixed inset-0 z-[70] flex animate-fade-in flex-col bg-ink/95 backdrop-blur" role="dialog" aria-modal="true">
      <div className="flex items-center justify-between p-4 text-white">
        <p className="text-sm text-white/60">
          {index + 1} / {images.length}
        </p>
        <button onClick={onClose} className="rounded-full p-2 hover:bg-white/10" aria-label={t("common.close")}>
          <X className="size-6" />
        </button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-4">
        <button onClick={prev} className="absolute left-2 z-10 rounded-full bg-white/10 p-3 text-white hover:bg-white/20 sm:left-6" aria-label={t("gallery.prev")}>
          <ChevronLeft className="size-6" />
        </button>
        <img key={img.id} src={img.url} alt={L(img.altFr, img.altEn)} className="max-h-full max-w-full animate-scale-in rounded-2xl object-contain" />
        <button onClick={next} className="absolute right-2 z-10 rounded-full bg-white/10 p-3 text-white hover:bg-white/20 sm:right-6" aria-label={t("gallery.next")}>
          <ChevronRight className="size-6" />
        </button>
      </div>
      <div className="flex flex-col items-center gap-3 p-6 text-center text-white">
        {(img.captionFr || img.captionEn) && <p className="font-display text-2xl">{L(img.captionFr, img.captionEn)}</p>}
        <ButtonLink to={slug ? `/booking?service=${slug}` : "/booking"} variant="pink" size="sm">
          {t("gallery.bookStyle")}
        </ButtonLink>
      </div>
    </div>
  );
}

export default function Gallery() {
  const { t, L } = useI18n();
  usePageTitle(t("gallery.title"));
  const [category, setCategory] = useState<string | undefined>();
  const { data: cats } = useCategories();
  const { data: settings } = useSettings();
  const { data, isLoading, isError, refetch } = useGallery(category);
  const [open, setOpen] = useState<number | null>(null);

  return (
    <div>
      <PageHeader eyebrow={t("gallery.eyebrow")} title={t("gallery.title")} text={t("gallery.text")}>
        {settings?.social.instagram && (
          <a href={settings.social.instagram} target="_blank" rel="noreferrer" className="mt-8 inline-flex items-center gap-2 rounded-full bg-white/10 px-5 py-2.5 text-sm font-semibold hover:bg-pink hover:text-ink">
            <Instagram className="size-4" /> {t("gallery.follow")}
          </a>
        )}
      </PageHeader>
      <div className="container-page py-12">
        <div className="mb-8 flex gap-2 overflow-x-auto pb-1">
          {[{ slug: undefined, nameFr: t("common.all"), nameEn: t("common.all") }, ...(cats ?? [])].map((c) => (
            <button
              key={c.slug ?? "all"}
              onClick={() => setCategory(c.slug)}
              className={clsx("h-10 shrink-0 rounded-full px-5 text-sm font-semibold transition", category === c.slug ? "bg-ink text-white" : "bg-white text-ink/70 ring-1 ring-line hover:text-ink")}
            >
              {L(c.nameFr, c.nameEn)}
            </button>
          ))}
        </div>
        {isError && <ErrorState onRetry={() => refetch()} />}
        {isLoading && (
          <div className="columns-2 gap-3 md:columns-3 lg:columns-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className={`mb-3 ${i % 3 ? "h-64" : "h-80"}`} />
            ))}
          </div>
        )}
        {!isLoading && data?.length === 0 && <EmptyState title={t("gallery.empty")} />}
        <div className="columns-2 gap-3 md:columns-3 lg:columns-4">
          {data?.map((img, i) => (
            <button key={img.id} onClick={() => setOpen(i)} className="group relative mb-3 block w-full animate-fade-up overflow-hidden rounded-3xl" style={{ animationDelay: `${(i % 8) * 50}ms` }}>
              <img src={img.url} alt={L(img.altFr, img.altEn)} loading="lazy" className={`w-full object-cover transition duration-700 group-hover:scale-105 ${i % 3 === 0 ? "aspect-[3/4]" : i % 3 === 1 ? "aspect-square" : "aspect-[4/5]"}`} />
              <div className="absolute inset-0 flex items-end bg-gradient-to-t from-ink/75 via-transparent to-transparent p-4 text-left opacity-0 transition group-hover:opacity-100">
                <div>
                  <p className="font-display text-lg text-white">{L(img.captionFr, img.captionEn)}</p>
                  {img.category && <p className="text-xs text-blush">{L(img.category.nameFr, img.category.nameEn ?? img.category.nameFr)}</p>}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
      {open != null && data && <Lightbox images={data} index={open} onClose={() => setOpen(null)} onMove={setOpen} />}
    </div>
  );
}
