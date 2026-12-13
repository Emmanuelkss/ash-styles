import { ButtonLink, StarIcon } from "../components/ui";
import { useI18n } from "../i18n";
import { usePageTitle } from "../lib/hooks";

export default function NotFound() {
  const { t } = useI18n();
  usePageTitle(t("notFound.title"));
  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center py-24 text-center">
      <StarIcon className="size-16 animate-scale-in text-pink" />
      <h1 className="mt-6 text-6xl">404</h1>
      <p className="mt-2 font-display text-2xl">{t("notFound.title")}</p>
      <p className="mt-2 text-mauve">{t("notFound.text")}</p>
      <ButtonLink to="/" className="mt-8">
        {t("notFound.home")}
      </ButtonLink>
    </div>
  );
}
