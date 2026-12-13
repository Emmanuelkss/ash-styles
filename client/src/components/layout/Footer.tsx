import { MapPin, Phone, Mail, Clock } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useI18n } from "../../i18n";
import { api, ApiError } from "../../lib/api";
import { hhmm, weekdayLong } from "../../lib/format";
import { useSettings } from "../../lib/hooks";
import { Button, Instagram } from "../ui";

function TikTok({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 1 1-2.59-2.59c.27 0 .53.04.77.12V9.8a5.7 5.7 0 1 0 4.91 5.6V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3a4.3 4.3 0 0 1-3.24-1.48z" />
    </svg>
  );
}

export function Newsletter({ dark = true }: { dark?: boolean }) {
  const { t, lang } = useI18n();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post("/newsletter", { email, locale: lang });
      setDone(true);
      toast.success(t("footer.subscribed"));
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : t("common.error"));
    } finally {
      setLoading(false);
    }
  }
  if (done) return <p className={dark ? "text-sm text-pink" : "text-sm text-success"}>{t("footer.subscribed")}</p>;
  return (
    <form onSubmit={submit} className="flex gap-2">
      <input
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder={t("footer.emailPlaceholder")}
        aria-label={t("footer.emailPlaceholder")}
        className={
          dark
            ? "h-11 min-w-0 flex-1 rounded-full border border-white/15 bg-white/5 px-4 text-sm text-white placeholder:text-white/40 focus:border-pink focus:outline-none"
            : "h-11 min-w-0 flex-1 rounded-full border border-line bg-white px-4 text-sm focus:border-pink focus:outline-none"
        }
      />
      <Button type="submit" variant="pink" size="sm" className="h-11" loading={loading}>
        {t("footer.subscribe")}
      </Button>
    </form>
  );
}

export function Footer() {
  const { t, lang } = useI18n();
  const { data: s } = useSettings();
  const address = s ? [s.address.line, s.address.city].filter(Boolean).join(", ") : "";
  const tel = s?.phone?.replace(/[^\d+]/g, "");

  return (
    <footer className="relative overflow-hidden bg-ink text-white">
      <div className="pointer-events-none absolute -top-40 right-[-10%] size-[520px] rounded-full bg-pink/10 blur-3xl" />
      <div className="container-page relative grid gap-12 py-16 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <img src="/brand/logo.png" alt="Ash Styles" className="h-16 w-auto" loading="lazy" />
          <p className="mt-5 max-w-xs text-sm leading-relaxed text-white/60">{t("footer.tagline")}</p>
          <div className="mt-6 flex gap-2">
            {s?.social.instagram && (
              <a href={s.social.instagram} target="_blank" rel="noreferrer" className="rounded-full bg-white/10 p-2.5 transition hover:bg-pink hover:text-ink" aria-label="Instagram">
                <Instagram className="size-5" />
              </a>
            )}
            {s?.social.tiktok && (
              <a href={s.social.tiktok} target="_blank" rel="noreferrer" className="rounded-full bg-white/10 p-2.5 transition hover:bg-pink hover:text-ink" aria-label="TikTok">
                <TikTok className="size-5" />
              </a>
            )}
          </div>
        </div>

        <div>
          <h3 className="eyebrow mb-5 !text-pink">{t("footer.contact")}</h3>
          <ul className="space-y-3.5 text-sm text-white/75">
            {address && (
              <li className="flex gap-3">
                <MapPin className="mt-0.5 size-4 shrink-0 text-pink" />
                <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`} target="_blank" rel="noreferrer" className="hover:text-white">
                  {address}
                  {s?.address.province ? `, ${s.address.province}` : ""}
                </a>
              </li>
            )}
            {s?.phone && (
              <li className="flex gap-3">
                <Phone className="mt-0.5 size-4 shrink-0 text-pink" />
                <a href={`tel:${tel}`} className="hover:text-white">
                  {s.phone}
                </a>
              </li>
            )}
            {s?.email && (
              <li className="flex gap-3">
                <Mail className="mt-0.5 size-4 shrink-0 text-pink" />
                <a href={`mailto:${s.email}`} className="hover:text-white">
                  {s.email}
                </a>
              </li>
            )}
            <li className="flex gap-3">
              <Clock className="mt-0.5 size-4 shrink-0 text-pink" />
              {t("footer.byAppointment")}
            </li>
          </ul>
        </div>

        <div>
          <h3 className="eyebrow mb-5 !text-pink">{t("footer.hours")}</h3>
          <ul className="space-y-2 text-sm">
            {s?.hours.length
              ? [1, 2, 3, 4, 5, 6, 0].map((d) => {
                  const h = s.hours.find((x) => x.dayOfWeek === d);
                  return (
                    <li key={d} className="flex justify-between gap-4 text-white/75">
                      <span className="capitalize">{weekdayLong(d, lang)}</span>
                      <span className={h?.isOpen ? "text-white" : "text-white/40"}>{h?.isOpen ? `${hhmm(h.openTime, lang)} – ${hhmm(h.closeTime, lang)}` : t("common.closed")}</span>
                    </li>
                  );
                })
              : null}
          </ul>
        </div>

        <div>
          <h3 className="eyebrow mb-5 !text-pink">{t("footer.newsletter")}</h3>
          <p className="mb-4 text-sm text-white/60">{t("footer.newsletterText")}</p>
          <Newsletter />
          <h3 className="eyebrow mb-3 mt-8 !text-pink">{t("footer.explore")}</h3>
          <ul className="grid grid-cols-2 gap-2 text-sm text-white/75">
            <li><Link to="/services" className="hover:text-white">{t("nav.services")}</Link></li>
            <li><Link to="/gallery" className="hover:text-white">{t("nav.gallery")}</Link></li>
            <li><Link to="/booking" className="hover:text-white">{t("nav.book")}</Link></li>
            <li><Link to="/policies" className="hover:text-white">{t("nav.policies")}</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-col items-center justify-between gap-3 py-6 text-xs text-white/50 sm:flex-row">
          <p>
            © {new Date().getFullYear()} {s?.businessName ?? "Ash Styles"}. {t("footer.rights")}
          </p>
          <div className="flex gap-5">
            <Link to="/privacy" className="hover:text-white">{t("footer.privacy")}</Link>
            <Link to="/terms" className="hover:text-white">{t("footer.terms")}</Link>
            <Link to="/policies" className="hover:text-white">{t("nav.policies")}</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
