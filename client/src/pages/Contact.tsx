import { Mail, MapPin, Navigation, Phone } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { PageHeader } from "../components/PageHeader";
import { Button, Field, Input, Instagram, Textarea } from "../components/ui";
import { useI18n } from "../i18n";
import { api, ApiError } from "../lib/api";
import { hhmm, weekdayLong } from "../lib/format";
import { usePageTitle, useSettings } from "../lib/hooks";

export default function Contact() {
  const { t, lang } = useI18n();
  usePageTitle(t("contact.title"));
  const { data: s } = useSettings();
  const [form, setForm] = useState({ name: "", email: "", phone: "", message: "", website: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const address = s ? [s.address.line, s.address.city, s.address.province].filter(Boolean).join(", ") : "";
  const tel = s?.phone?.replace(/[^\d+]/g, "");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErrors({});
    try {
      await api.post("/contact", form);
      setSent(true);
      toast.success(t("contact.sent"));
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fields ?? {});
        toast.error(err.message);
      }
    } finally {
      setLoading(false);
    }
  }
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  return (
    <div>
      <PageHeader eyebrow={t("contact.eyebrow")} title={t("contact.title")} text={t("contact.text")} />
      <div className="container-page grid gap-8 py-16 lg:grid-cols-[1fr_1.1fr]">
        <div className="space-y-4">
          {s?.phone && (
            <a href={`tel:${tel}`} className="card flex items-center gap-5 p-6 transition hover:shadow-lift">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-pink text-ink">
                <Phone className="size-5" />
              </span>
              <div>
                <p className="eyebrow">{t("contact.call")}</p>
                <p className="font-display text-2xl">{s.phone}</p>
              </div>
            </a>
          )}
          {s?.email && (
            <a href={`mailto:${s.email}`} className="card flex items-center gap-5 p-6 transition hover:shadow-lift">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-blush text-ink">
                <Mail className="size-5" />
              </span>
              <div>
                <p className="eyebrow">{t("contact.email")}</p>
                <p className="font-display text-xl">{s.email}</p>
              </div>
            </a>
          )}
          {s?.social.instagram && (
            <a href={s.social.instagram} target="_blank" rel="noreferrer" className="card flex items-center gap-5 p-6 transition hover:shadow-lift">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-ink text-pink">
                <Instagram className="size-5" />
              </span>
              <p className="font-display text-xl">Instagram</p>
            </a>
          )}
          {address && (
            <div className="card overflow-hidden">
              <div className="flex items-center gap-5 p-6">
                <span className="flex size-12 items-center justify-center rounded-2xl bg-mauve text-white">
                  <MapPin className="size-5" />
                </span>
                <div className="flex-1">
                  <p className="eyebrow">{t("contact.address")}</p>
                  <p className="font-display text-xl">{address}</p>
                </div>
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="hidden items-center gap-1.5 rounded-full bg-sand px-4 py-2 text-sm font-semibold hover:bg-blush sm:flex"
                >
                  <Navigation className="size-4" /> {t("contact.directions")}
                </a>
              </div>
              <iframe
                title="Google Maps"
                src={`https://www.google.com/maps?q=${encodeURIComponent(address)}&output=embed`}
                className="h-72 w-full border-0 grayscale-[30%]"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          )}
          <div className="card p-6">
            <p className="eyebrow mb-4">{t("footer.hours")}</p>
            <ul className="space-y-2 text-sm">
              {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                const h = s?.hours.find((x) => x.dayOfWeek === d);
                return (
                  <li key={d} className="flex justify-between">
                    <span className="capitalize">{weekdayLong(d, lang)}</span>
                    <span className={h?.isOpen ? "font-semibold" : "text-mauve"}>{h?.isOpen ? `${hhmm(h.openTime, lang)} – ${hhmm(h.closeTime, lang)}` : t("common.closed")}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        <div className="card h-fit p-7 sm:p-10 lg:sticky lg:top-28">
          <h2 className="text-3xl">{t("contact.formTitle")}</h2>
          {sent ? (
            <p className="mt-6 rounded-2xl bg-success/10 p-5 text-success">{t("contact.sent")}</p>
          ) : (
            <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
              <Field label={t("contact.name")} error={errors.name} required>
                <Input value={form.name} onChange={set("name")} autoComplete="name" required invalid={!!errors.name} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t("contact.email")} error={errors.email} required>
                  <Input type="email" value={form.email} onChange={set("email")} autoComplete="email" required invalid={!!errors.email} />
                </Field>
                <Field label={t("contact.phone")} error={errors.phone}>
                  <Input type="tel" value={form.phone} onChange={set("phone")} autoComplete="tel" />
                </Field>
              </div>
              <Field label={t("contact.message")} error={errors.message} required>
                <Textarea value={form.message} onChange={set("message")} rows={5} required invalid={!!errors.message} />
              </Field>
              <input type="text" name="website" value={form.website} onChange={set("website")} className="hidden" tabIndex={-1} autoComplete="off" aria-hidden />
              <Button type="submit" variant="primary" size="lg" className="w-full" loading={loading}>
                {t("contact.send")}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
