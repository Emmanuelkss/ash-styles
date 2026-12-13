import { HeartHandshake, MapPin, ShieldCheck, Sparkles } from "lucide-react";
import { PageHeader } from "../components/PageHeader";
import { ButtonLink, SectionHeading } from "../components/ui";
import { useI18n } from "../i18n";
import { usePageTitle, useReveal, useSettings } from "../lib/hooks";

export default function About() {
  const { t, L } = useI18n();
  usePageTitle(t("nav.about"));
  const { data: s } = useSettings();
  const ref = useReveal<HTMLDivElement>();
  const values = [
    { icon: ShieldCheck, text: t("about.value1") },
    { icon: Sparkles, text: t("about.value2") },
    { icon: HeartHandshake, text: t("about.value3") },
  ];
  return (
    <div ref={ref}>
      <PageHeader eyebrow={t("about.eyebrow")} title={t("about.title")} />
      <section className="container-page grid gap-14 py-20 lg:grid-cols-2 lg:items-center">
        <div className="reveal overflow-hidden rounded-[2.5rem] shadow-lift">
          <img src="/placeholders/soft-locs.svg" alt="" className="aspect-[4/5] w-full object-cover" />
        </div>
        <div>
          <img src="/brand/logo.png" alt="Ash Styles" className="reveal h-20 w-auto rounded-2xl bg-ink p-3" />
          <p className="reveal mt-8 font-display text-3xl leading-snug">{L(s?.aboutFr, s?.aboutEn)}</p>
          <div className="mt-10 space-y-4">
            <h2 className="reveal eyebrow">{t("about.valuesTitle")}</h2>
            {values.map(({ icon: Icon, text }) => (
              <div key={text} className="reveal flex gap-4 rounded-3xl bg-white p-5 ring-1 ring-line">
                <Icon className="mt-0.5 size-5 shrink-0 text-pink-deep" />
                <p className="text-ink/80">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="bg-sand/70 py-20">
        <div className="container-page text-center">
          <SectionHeading eyebrow={t("about.visit")} title={s?.address.city ?? ""} text={[s?.address.line, s?.address.city, s?.address.province].filter(Boolean).join(", ")} />
          <div className="reveal mt-8 flex flex-wrap justify-center gap-3">
            <ButtonLink to="/booking" variant="pink">
              {t("nav.book")}
            </ButtonLink>
            <ButtonLink to="/contact" variant="outline">
              <MapPin className="size-4" /> {t("nav.contact")}
            </ButtonLink>
          </div>
        </div>
      </section>
    </div>
  );
}
