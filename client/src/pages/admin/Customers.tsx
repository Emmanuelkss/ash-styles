import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Mail, Phone, Search } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { AdminTitle, Pagination, StatCard } from "../../components/admin/AdminLayout";
import { Badge, Button, EmptyState, Input, PageLoader, PaymentBadge, StarIcon, StatusBadge, Textarea } from "../../components/ui";
import { CalendarDays, CircleDollarSign, Star } from "lucide-react";
import { api, qs } from "../../lib/api";
import { onAdminError } from "../../lib/admin";
import { dateShort, money, time } from "../../lib/format";
import type { Appointment, Paged, PaymentInfo } from "../../lib/types";

interface CustomerRow {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  hasAccount: boolean;
  createdAt: string;
  appointmentsCount: number;
  lastVisit: string | null;
  totalPaidCents: number;
  loyaltyStamps: number;
  loyaltyRewards: number;
}

export function Customers() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "customers", search, page],
    queryFn: () => api.get<Paged<CustomerRow>>(`/admin/customers${qs({ search, page })}`),
    placeholderData: keepPreviousData,
  });
  return (
    <div>
      <AdminTitle title="Clientèle" subtitle="Historique, coordonnées et fidélité de chaque cliente." />
      <div className="relative mb-5">
        <Search className="absolute top-1/2 left-4 size-4 -translate-y-1/2 text-mauve" />
        <Input placeholder="Rechercher par nom, courriel ou téléphone…" value={search} onChange={(e) => (setSearch(e.target.value), setPage(1))} className="pl-11" />
      </div>
      {isLoading ? (
        <PageLoader />
      ) : !data?.items.length ? (
        <EmptyState title="Aucune cliente trouvée" />
      ) : (
        <div className="card overflow-hidden">
          <ul className="divide-y divide-line">
            {data.items.map((c) => (
              <li key={c.id}>
                <Link to={`/admin/customers/${c.id}`} className="grid items-center gap-2 px-5 py-4 transition hover:bg-blush-soft/40 md:grid-cols-[1.5fr_1.3fr_0.7fr_0.8fr_0.7fr] md:gap-4">
                  <span className="flex items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-blush font-display text-lg">{c.fullName[0]}</span>
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{c.fullName}</span>
                      <span className="text-xs text-mauve">{c.hasAccount ? <Badge tone="pink">Compte</Badge> : "Invitée"}</span>
                    </span>
                  </span>
                  <span className="min-w-0 text-sm">
                    <span className="block truncate">{c.email}</span>
                    <span className="text-mauve">{c.phone}</span>
                  </span>
                  <span className="text-sm">{c.appointmentsCount} rdv</span>
                  <span className="text-sm font-semibold">{money(c.totalPaidCents, "fr")}</span>
                  <span className="flex items-center gap-1 text-sm">
                    <StarIcon className="size-4 text-pink" /> {c.loyaltyStamps}
                    {c.loyaltyRewards > 0 && <Badge tone="ink">+{c.loyaltyRewards} récompense</Badge>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      {data && <Pagination page={page} pageSize={data.pageSize} total={data.total} onChange={setPage} />}
    </div>
  );
}

interface CustomerDetail {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  locale: string;
  marketingOptIn: boolean;
  adminNotes: string | null;
  loyaltyStamps: number;
  loyaltyRewards: number;
  createdAt: string;
  account: { createdAt: string; verified: boolean } | null;
  appointments: Appointment[];
  payments: (PaymentInfo & { reference: string; serviceNameFr: string })[];
}

export function CustomerDetailPage() {
  const { id } = useParams();
  const qc = useQueryClient();
  const { data: c, isLoading } = useQuery({ queryKey: ["admin", "customer", id], queryFn: () => api.get<CustomerDetail>(`/admin/customers/${id}`) });
  const [notes, setNotes] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.patch(`/admin/customers/${id}`, body),
    onSuccess: () => {
      toast.success("Enregistré.");
      setNotes(null);
      qc.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: onAdminError,
  });
  if (isLoading || !c) return <PageLoader />;
  const paid = c.payments.filter((p) => ["SUCCEEDED", "PARTIALLY_REFUNDED", "REFUNDED"].includes(p.status)).reduce((s, p) => s + p.amountCents - p.refundedCents, 0);
  const balance = c.appointments.filter((a) => ["CONFIRMED", "COMPLETED", "REQUESTED"].includes(a.status)).reduce((s, a) => s + a.balanceCents, 0);
  return (
    <div>
      <Link to="/admin/customers" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-mauve hover:text-ink">
        <ArrowLeft className="size-4" /> Clientèle
      </Link>
      <AdminTitle title={c.fullName} subtitle={`Cliente depuis le ${dateShort(c.createdAt, "fr")} · ${c.account ? (c.account.verified ? "Compte vérifié" : "Compte non vérifié") : "Réservations en invitée"}`} />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard tone="ink" icon={CircleDollarSign} label="Total payé" value={money(paid, "fr")} hint={balance ? `Solde ouvert : ${money(balance, "fr")}` : undefined} />
        <StatCard icon={CalendarDays} label="Rendez-vous" value={c.appointments.length} />
        <StatCard tone="pink" icon={Star} label="Carte fidélité" value={`${c.loyaltyStamps} étampe(s)`} hint={`${c.loyaltyRewards} récompense(s) disponible(s)`} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <div className="card p-6">
            <p className="mb-4 font-display text-xl">Rendez-vous</p>
            {c.appointments.length === 0 ? (
              <p className="text-sm text-mauve">Aucun rendez-vous.</p>
            ) : (
              <ul className="divide-y divide-line">
                {c.appointments.map((a) => (
                  <li key={a.id}>
                    <Link to={`/admin/appointments?ref=${a.reference}`} className="flex flex-wrap items-center gap-3 py-3 hover:opacity-80">
                      <span className="w-28 text-sm">
                        <span className="block font-semibold">{dateShort(a.startAt, "fr")}</span>
                        <span className="text-mauve">{time(a.startAt, "fr")}</span>
                      </span>
                      <span className="min-w-0 flex-1 truncate">{a.serviceNameFr}</span>
                      <StatusBadge status={a.status} />
                      <span className="w-24 text-right text-sm font-semibold">{money(a.totalCents + a.lateFeeCents, "fr")}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="card p-6">
            <p className="mb-4 font-display text-xl">Paiements</p>
            {c.payments.length === 0 ? (
              <p className="text-sm text-mauve">Aucun paiement.</p>
            ) : (
              <ul className="divide-y divide-line">
                {c.payments.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                    <span className="w-28">{p.paidAt ? dateShort(p.paidAt, "fr") : "—"}</span>
                    <span className="min-w-0 flex-1 truncate">
                      {p.serviceNameFr} · {p.methodDescription}
                    </span>
                    {p.receiptNumber && (
                      <a href={`/api/booking/receipts/${p.receiptNumber}`} target="_blank" rel="noreferrer" className="text-xs font-semibold underline">
                        {p.receiptNumber}
                      </a>
                    )}
                    <PaymentBadge status={p.status} />
                    <span className="w-20 text-right font-semibold">{money(p.amountCents, "fr")}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <aside className="space-y-6">
          <div className="card space-y-3 p-6 text-sm">
            <p className="font-display text-xl">Coordonnées</p>
            <a href={`tel:${c.phone.replace(/[^\d+]/g, "")}`} className="flex items-center gap-2 hover:underline">
              <Phone className="size-4 text-mauve" /> {c.phone}
            </a>
            <a href={`mailto:${c.email}`} className="flex items-center gap-2 break-all hover:underline">
              <Mail className="size-4 text-mauve" /> {c.email}
            </a>
            <p className="text-mauve">
              Langue : {c.locale === "fr" ? "Français" : "English"} · Promotions : {c.marketingOptIn ? "oui" : "non"}
            </p>
          </div>
          <div className="card p-6">
            <p className="mb-3 font-display text-xl">Notes privées</p>
            <Textarea rows={4} value={notes ?? c.adminNotes ?? ""} onChange={(e) => setNotes(e.target.value)} placeholder="Allergies, préférences, sensibilité du cuir chevelu…" />
            {notes !== null && (
              <Button size="sm" className="mt-2" loading={save.isPending} onClick={() => save.mutate({ adminNotes: notes || null })}>
                Enregistrer
              </Button>
            )}
          </div>
          <div className="card p-6">
            <p className="mb-3 font-display text-xl">Ajuster la fidélité</p>
            <div className="flex flex-wrap items-center gap-2 [&>button]:whitespace-nowrap">
              <Button size="sm" variant="outline" onClick={() => save.mutate({ loyaltyStamps: Math.max(0, c.loyaltyStamps - 1) })}>
                −1 étampe
              </Button>
              <Button size="sm" variant="outline" onClick={() => save.mutate({ loyaltyStamps: c.loyaltyStamps + 1 })}>
                +1 étampe
              </Button>
              <Button size="sm" variant="outline" onClick={() => save.mutate({ loyaltyRewards: c.loyaltyRewards + 1 })}>
                +1 récompense
              </Button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
