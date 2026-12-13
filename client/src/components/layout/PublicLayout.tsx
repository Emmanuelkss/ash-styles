import { Sparkles, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { useI18n } from "../../i18n";
import { money } from "../../lib/format";
import { useGlobalReveal, usePromotions } from "../../lib/hooks";
import { CurveIntoFooter, PageTransition, Preloader, useSmoothScroll } from "../motion";
import { Footer } from "./Footer";
import { Header } from "./Header";

export function DemoRibbon() {
  const { t } = useI18n();
  if (import.meta.env.VITE_DEMO_MODE !== "true") return null;
  return <div className="bg-blush py-1.5 text-center text-xs font-semibold text-ink">{t("common.demo")}</div>;
}

function PromoBar() {
  const { L, lang } = useI18n();
  const { data } = usePromotions();
  const [hidden, setHidden] = useState(() => sessionStorage.getItem("ash.promo.hidden") === "1");
  const promo = data?.[0];
  if (!promo || hidden) return null;
  const value = promo.discountType === "PERCENT" ? `-${promo.discountValue} %` : `-${money(promo.discountValue, lang)}`;
  return (
    <div className="relative bg-pink text-ink">
      <Link to="/booking" className="container-page flex items-center justify-center gap-2 py-2 pr-10 text-center text-sm font-semibold">
        <Sparkles className="size-4 shrink-0" />
        <span>
          {L(promo.titleFr, promo.titleEn)} <span className="hidden sm:inline">· {value}</span>
          {promo.code && <span className="ml-2 rounded-full bg-ink px-2 py-0.5 text-xs tracking-wider text-pink">{promo.code}</span>}
        </span>
      </Link>
      <button
        onClick={() => {
          sessionStorage.setItem("ash.promo.hidden", "1");
          setHidden(true);
        }}
        className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1 hover:bg-ink/10"
        aria-label="Close"
      >
        <X className="size-4" />
      </button>
    </div>
  );
}

export function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [pathname]);
  return null;
}

export function PublicLayout() {
  useSmoothScroll();
  useGlobalReveal();
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:rounded-full focus:bg-white focus:px-4 focus:py-2">
        Skip to content
      </a>
      <DemoRibbon />
      <PromoBar />
      <Header />
      <Preloader />
      <main id="main" className="flex-1">
        <PageTransition>
          <Outlet />
        </PageTransition>
      </main>
      <CurveIntoFooter />
      <Footer />
    </div>
  );
}
