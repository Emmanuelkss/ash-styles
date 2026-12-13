import { useQuery } from "@tanstack/react-query";
import { AlertCircle, CalendarCheck, CalendarClock, CheckCircle2, CircleDollarSign, Hourglass, Star, UserPlus, XCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AdminTitle, StatCard } from "../../components/admin/AdminLayout";
import { ButtonLink, PageLoader, PaymentBadge, StatusBadge } from "../../components/ui";
import { api } from "../../lib/api";
import { STATUS_FR } from "../../lib/admin";
import { dateShort, money, time } from "../../lib/format";
import type { AppointmentStatus, PaymentStatus } from "../../lib/types";

interface Dash {
  totals: {
    appointments: number;
    upcoming: number;
    pendingRequests: number;
    completed: number;
    cancelled: number;
    noShow: number;
    revenueCents: number;
    revenueMonthCents: number;
    outstandingCents: number;
    newCustomers: number;
    totalCustomers: number;
    pendingReviews: number;
  };
  months: { month: string; revenueCents: number; appointments: number }[];
  statusBreakdown: { status: AppointmentStatus; count: number }[];
  recentPayments: { id: string; amountCents: number; refundedCents: number; status: PaymentStatus; kind: string; paidAt: string | null; createdAt: string; customerName: string; reference: string; serviceName: string }[];
  nextAppointments: { id: string; reference: string; status: AppointmentStatus; startAt: string; serviceNameFr: string; customerName: string; customerPhone: string }[];
}

const COLORS: Record<string, string> = { CONFIRMED: "#2f8f6a", COMPLETED: "#17111a", CANCELLED: "#c4415b", NO_SHOW: "#e0648b", REQUESTED: "#c58a1b", PENDING_PAYMENT: "#b493a0", EXPIRED: "#eadfe2" };

export default function Dashboard() {
  const { data, isLoading } = useQuery({ queryKey: ["admin", "dashboard"], queryFn: () => api.get<Dash>("/admin/dashboard") });
  if (isLoading || !data) return <PageLoader />;
  const t = data.totals;
  const months = data.months.map((m) => ({
    ...m,
    label: new Intl.DateTimeFormat("fr-CA", { month: "short", timeZone: "UTC" }).format(new Date(`${m.month}-15T00:00:00Z`)),
    revenue: m.revenueCents / 100,
  }));
  const pie = data.statusBreakdown.filter((s) => s.status !== "EXPIRED" && s.count > 0);

  return (
    <div>
      <AdminTitle
        title="Bonjour Ash ★"
        subtitle={new Intl.DateTimeFormat("fr-CA", { dateStyle: "full", timeZone: "America/Toronto" }).format(new Date())}
        actions={
          <ButtonLink to="/admin/appointments?new=1" variant="pink">
            + Nouveau rendez-vous
          </ButtonLink>
        }
      />

      {t.pendingRequests > 0 && (
        <Link to="/admin/appointments?status=REQUESTED" className="mb-6 flex items-center gap-3 rounded-3xl bg-warning/10 p-4 text-sm font-semibold text-warning ring-1 ring-warning/20 transition hover:bg-warning/15">
          <AlertCircle className="size-5" />
          {t.pendingRequests} réservation{t.pendingRequests > 1 ? "s" : ""} en attente de dépôt. Confirmez-les quand le dépôt est reçu. →
        </Link>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 [&>*]:min-w-0">
        <StatCard tone="ink" icon={CircleDollarSign} label="Revenus ce mois-ci" value={money(t.revenueMonthCents, "fr")} hint={`Total : ${money(t.revenueCents, "fr")}`} />
        <StatCard icon={CalendarClock} label="Rendez-vous à venir" value={t.upcoming} hint={`${t.appointments} au total`} />
        <StatCard icon={Hourglass} label="Soldes à percevoir" value={money(t.outstandingCents, "fr")} hint="Rendez-vous actifs et complétés" />
        <StatCard tone="pink" icon={UserPlus} label="Nouvelles clientes (30 j)" value={t.newCustomers} hint={`${t.totalCustomers} au total`} />
        <StatCard icon={CheckCircle2} label="Complétés" value={t.completed} />
        <StatCard icon={XCircle} label="Annulés" value={t.cancelled} hint={`${t.noShow} absence(s)`} />
        <StatCard icon={CalendarCheck} label="En attente du dépôt" value={t.pendingRequests} />
        <StatCard icon={Star} label="Avis à approuver" value={t.pendingReviews} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3 [&>*]:min-w-0">
        <div className="card p-6 lg:col-span-2">
          <p className="font-display text-xl">Revenus — 6 derniers mois</p>
          <div className="mt-4 h-64">
            <ResponsiveContainer>
              <BarChart data={months} margin={{ left: -10, right: 4 }}>
                <CartesianGrid vertical={false} stroke="#eadfe2" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "#8f6772", fontSize: 12 }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fill: "#8f6772", fontSize: 12 }} tickFormatter={(v) => `${v} $`} />
                <Tooltip cursor={{ fill: "#fbe8e8" }} formatter={(v) => [`${Number(v ?? 0).toFixed(2)} $`, "Revenus"]} contentStyle={{ borderRadius: 16, border: "1px solid #eadfe2" }} />
                <Bar dataKey="revenue" radius={[10, 10, 4, 4]} fill="#f188a7" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card p-6">
          <p className="font-display text-xl">Statut des rendez-vous</p>
          <div className="mt-2 h-48">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={pie} dataKey="count" nameKey="status" innerRadius={50} outerRadius={80} paddingAngle={3} stroke="none">
                  {pie.map((p) => (
                    <Cell key={p.status} fill={COLORS[p.status]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v, n) => [String(v ?? ""), STATUS_FR[String(n)]]} contentStyle={{ borderRadius: 16, border: "1px solid #eadfe2" }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="mt-2 space-y-1.5 text-sm">
            {pie.map((p) => (
              <li key={p.status} className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full" style={{ background: COLORS[p.status] }} /> {STATUS_FR[p.status]}
                </span>
                <span className="font-semibold">{p.count}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <div className="card p-6">
          <div className="mb-4 flex items-center justify-between">
            <p className="font-display text-xl">Prochains rendez-vous</p>
            <Link to="/admin/appointments" className="text-sm font-semibold text-mauve hover:text-ink">
              Tout voir →
            </Link>
          </div>
          {data.nextAppointments.length === 0 ? (
            <p className="text-sm text-mauve">Aucun rendez-vous à venir.</p>
          ) : (
            <ul className="divide-y divide-line">
              {data.nextAppointments.map((a) => (
                <li key={a.id}>
                  <Link to={`/admin/appointments?ref=${a.reference}`} className="flex items-center gap-4 py-3 hover:opacity-80">
                    <div className="w-16 shrink-0 rounded-2xl bg-blush-soft py-2 text-center">
                      <p className="text-xs text-mauve uppercase">{dateShort(a.startAt, "fr").split(" ").slice(0, 2).join(" ")}</p>
                      <p className="font-display text-lg">{time(a.startAt, "fr")}</p>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{a.customerName}</p>
                      <p className="truncate text-sm text-mauve">{a.serviceNameFr}</p>
                    </div>
                    <StatusBadge status={a.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="card p-6">
          <div className="mb-4 flex items-center justify-between">
            <p className="font-display text-xl">Transactions récentes</p>
            <Link to="/admin/payments" className="text-sm font-semibold text-mauve hover:text-ink">
              Tout voir →
            </Link>
          </div>
          {data.recentPayments.length === 0 ? (
            <p className="text-sm text-mauve">Aucune transaction.</p>
          ) : (
            <ul className="divide-y divide-line">
              {data.recentPayments.map((p) => (
                <li key={p.id} className="flex items-center gap-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{p.customerName}</p>
                    <p className="truncate text-sm text-mauve">
                      {p.serviceName} · {p.paidAt ? dateShort(p.paidAt, "fr") : dateShort(p.createdAt, "fr")}
                    </p>
                  </div>
                  <PaymentBadge status={p.status} />
                  <p className="w-20 text-right font-display text-lg">{money(p.amountCents, "fr")}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
