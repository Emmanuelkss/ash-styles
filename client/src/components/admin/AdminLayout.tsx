import clsx from "clsx";
import { CalendarDays, Clock, CreditCard, ExternalLink, Image, LayoutDashboard, LogOut, Mail, Menu, Scissors, Settings, Star, Tag, Users, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, Navigate, NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../lib/auth";
import { DemoRibbon } from "../layout/PublicLayout";
import { PageLoader } from "../ui";

const NAV = [
  { to: "/admin", label: "Vue d'ensemble", icon: LayoutDashboard, end: true },
  { to: "/admin/appointments", label: "Rendez-vous", icon: CalendarDays },
  { to: "/admin/customers", label: "Clientèle", icon: Users },
  { to: "/admin/payments", label: "Paiements", icon: CreditCard },
  { to: "/admin/services", label: "Services & prix", icon: Scissors },
  { to: "/admin/gallery", label: "Galerie", icon: Image },
  { to: "/admin/availability", label: "Disponibilités", icon: Clock },
  { to: "/admin/promotions", label: "Promotions", icon: Tag },
  { to: "/admin/reviews", label: "Avis", icon: Star },
  { to: "/admin/newsletter", label: "Infolettre", icon: Mail },
  { to: "/admin/settings", label: "Paramètres", icon: Settings },
];

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { me, logout } = useAuth();
  return (
    <div className="flex h-full flex-col bg-ink text-white">
      <div className="flex h-20 items-center px-6">
        <Link to="/admin" onClick={onNavigate}>
          <img src="/brand/logo.png" alt="Ash Styles" className="h-11 w-auto" />
        </Link>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              clsx("flex items-center gap-3 rounded-2xl px-4 py-2.5 text-sm font-medium transition", isActive ? "bg-white/10 text-pink" : "text-white/70 hover:bg-white/5 hover:text-white")
            }
          >
            <Icon className="size-[18px]" /> {label}
          </NavLink>
        ))}
      </nav>
      <div className="space-y-1 border-t border-white/10 p-3">
        <Link to="/" className="flex items-center gap-3 rounded-2xl px-4 py-2.5 text-sm text-white/60 hover:text-white">
          <ExternalLink className="size-[18px]" /> Voir le site
        </Link>
        <button onClick={() => logout()} className="flex w-full items-center gap-3 rounded-2xl px-4 py-2.5 text-sm text-white/60 hover:text-white">
          <LogOut className="size-[18px]" /> Déconnexion
        </button>
        <p className="truncate px-4 pt-2 text-xs text-white/40">{me?.email}</p>
      </div>
    </div>
  );
}

export function AdminLayout() {
  const { me, loading } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  useEffect(() => {
    document.title = "Tableau de bord · Ash Styles";
  }, [pathname]);
  if (loading) return <PageLoader />;
  if (!me) return <Navigate to={`/login?next=${encodeURIComponent(pathname)}`} replace />;
  if (me.role !== "ADMIN") return <Navigate to="/account" replace />;
  return (
    <div className="min-h-screen bg-cream">
      <DemoRibbon />
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 lg:block">
        <Sidebar />
      </aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink/50" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 animate-fade-in">
            <Sidebar onNavigate={() => setOpen(false)} />
          </div>
          <button className="absolute top-5 right-5 rounded-full bg-white p-2" onClick={() => setOpen(false)} aria-label="Fermer">
            <X className="size-5" />
          </button>
        </div>
      )}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-cream/90 px-5 backdrop-blur lg:hidden">
          <button onClick={() => setOpen(true)} className="rounded-full p-2 hover:bg-sand" aria-label="Menu">
            <Menu className="size-5" />
          </button>
          <img src="/brand/logo.png" alt="" className="h-8 rounded bg-ink px-2 py-1" />
        </header>
        <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export function AdminTitle({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <h1 className="text-4xl">{title}</h1>
        {subtitle && <p className="mt-1 text-mauve">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({ label, value, hint, icon: Icon, tone = "white" }: { label: string; value: string | number; hint?: string; icon: React.ComponentType<{ className?: string }>; tone?: "white" | "ink" | "pink" }) {
  return (
    <div className={clsx("rounded-3xl p-5 shadow-soft ring-1", tone === "ink" ? "bg-ink text-white ring-ink" : tone === "pink" ? "bg-blush ring-blush" : "bg-white ring-line")}>
      <div className="flex items-center justify-between">
        <p className={clsx("text-sm font-medium", tone === "ink" ? "text-white/70" : "text-mauve")}>{label}</p>
        <span className={clsx("flex size-9 items-center justify-center rounded-xl", tone === "ink" ? "bg-white/10 text-pink" : "bg-sand text-ink")}>
          <Icon className="size-4" />
        </span>
      </div>
      <p className="mt-3 font-display text-3xl">{value}</p>
      {hint && <p className={clsx("mt-1 text-xs", tone === "ink" ? "text-white/50" : "text-mauve")}>{hint}</p>}
    </div>
  );
}

export function Pagination({ page, pageSize, total, onChange }: { page: number; pageSize: number; total: number; onChange: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-between text-sm text-mauve">
      <span>
        {total} résultat{total > 1 ? "s" : ""} · page {page}/{pages}
      </span>
      <div className="flex gap-2">
        <button disabled={page <= 1} onClick={() => onChange(page - 1)} className="rounded-full bg-white px-4 py-2 font-semibold text-ink ring-1 ring-line disabled:opacity-40">
          ←
        </button>
        <button disabled={page >= pages} onClick={() => onChange(page + 1)} className="rounded-full bg-white px-4 py-2 font-semibold text-ink ring-1 ring-line disabled:opacity-40">
          →
        </button>
      </div>
    </div>
  );
}
