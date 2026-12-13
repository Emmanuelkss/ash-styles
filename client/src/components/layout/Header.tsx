import clsx from "clsx";
import { CalendarHeart, ChevronDown, LayoutDashboard, LogOut, Menu as MenuIcon, User, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useI18n } from "../../i18n";
import { useAuth } from "../../lib/auth";
import { ButtonLink } from "../ui";
import { Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from "../ui/primitives";
import { AnimatePresence, motion } from "motion/react";
import { EASE, Magnetic } from "../motion";

export function LangSwitch({ className, dark }: { className?: string; dark?: boolean }) {
  const { lang, setLang } = useI18n();
  return (
    <div className={clsx("flex rounded-full p-0.5 text-xs font-bold", dark ? "bg-white/10" : "bg-ink/5", className)} role="group" aria-label="Language">
      {(["fr", "en"] as const).map((l) => (
        <button
          key={l}
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          className={clsx("rounded-full px-2.5 py-1 uppercase transition", lang === l ? "bg-pink text-ink" : dark ? "text-white/70 hover:text-white" : "text-ink/60 hover:text-ink")}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

export function Header() {
  const { t } = useI18n();
  const { me, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const links = [
    { to: "/", label: t("nav.home"), end: true },
    { to: "/services", label: t("nav.services") },
    { to: "/gallery", label: t("nav.gallery") },
    { to: "/about", label: t("nav.about") },
    { to: "/contact", label: t("nav.contact") },
  ];

  return (
    <header className={clsx("sticky top-0 z-50 transition-all duration-300", scrolled || open ? "bg-ink/95 shadow-lift backdrop-blur-md" : "bg-ink")}>
      <div className="container-page flex h-[72px] items-center justify-between gap-4">
        <Link to="/" className="flex shrink-0 items-center" aria-label="Ash Styles — accueil">
          <img src="/brand/logo.png" alt="Ash Styles" className="h-11 w-auto" width={95} height={44} />
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              className={({ isActive }) => clsx("nav-underline relative rounded-full px-4 py-2 text-sm font-medium transition", isActive ? "text-pink" : "text-white/80 hover:text-white")}
            >
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <LangSwitch dark className="hidden sm:flex" />
          {me ? (
            <Menu>
              <MenuTrigger className="hidden items-center gap-2 rounded-full py-1 pr-3 pl-1 text-sm font-medium text-white/85 ring-1 ring-white/15 transition outline-none hover:bg-white/10 hover:text-white focus-visible:ring-pink data-[state=open]:bg-white/10 md:flex">
                <span className="flex size-8 items-center justify-center rounded-full bg-pink font-display text-base text-ink">{(me.customer?.fullName ?? me.email)[0]?.toUpperCase()}</span>
                <span className="max-w-28 truncate">{me.customer?.fullName?.split(" ")[0] ?? t("nav.account")}</span>
                <ChevronDown className="size-4 opacity-60" />
              </MenuTrigger>
              <MenuContent>
                <MenuLabel>{me.email}</MenuLabel>
                <MenuItem onSelect={() => navigate("/account")}>
                  <User /> {t("nav.account")}
                </MenuItem>
                <MenuItem onSelect={() => navigate("/booking")}>
                  <CalendarHeart /> {t("nav.book")}
                </MenuItem>
                {me.role === "ADMIN" && (
                  <MenuItem onSelect={() => navigate("/admin")}>
                    <LayoutDashboard /> {t("nav.admin")}
                  </MenuItem>
                )}
                <MenuSeparator />
                <MenuItem
                  className="text-danger [&_svg]:text-danger"
                  onSelect={async () => {
                    await logout();
                    navigate("/");
                  }}
                >
                  <LogOut /> {t("nav.logout")}
                </MenuItem>
              </MenuContent>
            </Menu>
          ) : (
            <Link to="/login" className="hidden items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium text-white/80 hover:text-white md:flex">
              <User className="size-4" /> {t("nav.login")}
            </Link>
          )}
          <Magnetic className="hidden sm:inline-flex">
            <ButtonLink to="/booking" variant="pink" size="sm">
              <CalendarHeart className="size-4" /> {t("nav.book")}
            </ButtonLink>
          </Magnetic>
          <button className="rounded-full p-2 text-white lg:hidden" onClick={() => setOpen((v) => !v)} aria-label={open ? t("nav.close") : t("nav.menu")} aria-expanded={open}>
            {open ? <X className="size-6" /> : <MenuIcon className="size-6" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
      {open && (
        <motion.div
          className="overflow-hidden border-t border-white/10 lg:hidden"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1, transition: { duration: 0.55, ease: EASE } }}
          exit={{ height: 0, opacity: 0, transition: { duration: 0.4, ease: EASE } }}
        >
          <nav className="container-page flex flex-col gap-1 py-4" aria-label="Mobile">
            {links.map((l, i) => (
              <motion.div key={l.to} initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1, transition: { duration: 0.6, ease: EASE, delay: 0.08 + i * 0.05 } }}>
                <NavLink
                  to={l.to}
                  end={l.end}
                  className={({ isActive }) => clsx("flex items-center gap-3 rounded-2xl px-4 py-3.5 font-display text-3xl", isActive ? "text-pink" : "text-white/90")}
                >
                  {({ isActive }) => (
                    <>
                      <span className={clsx("size-2 rounded-full bg-pink transition", isActive ? "scale-100" : "scale-0")} />
                      {l.label}
                    </>
                  )}
                </NavLink>
              </motion.div>
            ))}
            <div className="my-2 h-px bg-white/10" />
            {me?.role === "ADMIN" && (
              <Link to="/admin" className="flex items-center gap-2 rounded-2xl px-4 py-3.5 text-white/90">
                <LayoutDashboard className="size-5" /> {t("nav.admin")}
              </Link>
            )}
            {me ? (
              <>
                <Link to="/account" className="flex items-center gap-2 rounded-2xl px-4 py-3.5 text-white/90">
                  <User className="size-5" /> {t("nav.account")}
                </Link>
                <button onClick={() => logout()} className="flex items-center gap-2 rounded-2xl px-4 py-3.5 text-left text-white/70">
                  <LogOut className="size-5" /> {t("nav.logout")}
                </button>
              </>
            ) : (
              <Link to="/login" className="flex items-center gap-2 rounded-2xl px-4 py-3.5 text-white/90">
                <User className="size-5" /> {t("nav.login")}
              </Link>
            )}
            <div className="mt-3 flex items-center justify-between gap-3 px-1">
              <LangSwitch dark />
              <ButtonLink to="/booking" variant="pink" className="flex-1">
                <CalendarHeart className="size-4" /> {t("nav.book")}
              </ButtonLink>
            </div>
          </nav>
        </motion.div>
      )}
      </AnimatePresence>
    </header>
  );
}
