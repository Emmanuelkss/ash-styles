import { MapPin, Navigation } from "lucide-react";
import clsx from "clsx";
import { useI18n } from "../i18n";
import { useSettings } from "../lib/hooks";

/** The salon's address with a directions link (Google Maps). Renders nothing until an address is set. */
export function SalonAddress({ className, compact }: { className?: string; compact?: boolean }) {
  const { t } = useI18n();
  const { data: s } = useSettings();
  const line = s ? [s.address.line, s.address.city, s.address.province].filter(Boolean).join(", ") : "";
  if (!line) return null;
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(line)}`;
  if (compact)
    return (
      <div className={clsx("flex items-start gap-3", className)}>
        <MapPin className="mt-0.5 size-4 shrink-0 text-mauve" />
        <span>
          {line}
          <br />
          <a href={maps} target="_blank" rel="noreferrer" className="text-xs font-semibold underline underline-offset-2">
            {t("address.directions")}
          </a>
        </span>
      </div>
    );
  return (
    <div className={clsx("flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-blush-soft p-4", className)}>
      <div className="flex items-start gap-3">
        <MapPin className="mt-0.5 size-5 shrink-0 text-pink-deep" />
        <div>
          <p className="text-xs font-semibold tracking-wider text-mauve uppercase">{t("address.title")}</p>
          <p className="font-semibold">{line}</p>
        </div>
      </div>
      <a href={maps} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white">
        <Navigation className="size-4" /> {t("address.directions")}
      </a>
    </div>
  );
}
