import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { RotateCcw, Search } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { AdminTitle, Pagination, StatCard } from "../../components/admin/AdminLayout";
import { Badge, ConfirmDialog, EmptyState, Field, Input, PageLoader, PaymentBadge } from "../../components/ui";
import { CircleDollarSign, Hourglass, PiggyBank, Undo2 } from "lucide-react";
import { api, qs } from "../../lib/api";
import { dollars, onAdminError, toCents } from "../../lib/admin";
import { dateShort, money } from "../../lib/format";
import { useSettings } from "../../lib/hooks";
import type { PaymentStatus } from "../../lib/types";

interface Row {
  id: string;
  kind: string;
  provider: "STRIPE" | "IN_PERSON";
  status: PaymentStatus;
  amountCents: number;
  refundedCents: number;
  methodDescription: string | null;
  transactionId: string | null;
  paidAt: string | null;
  createdAt: string;
  receiptNumber: string | null;
  customer: { id: string; fullName: string; email: string };
  reference: string;
  serviceName: string;
  appointmentAt: string;
  balanceCents: number;
}

const KIND: Record<string, string> = { DEPOSIT: "Dépôt", FULL: "Complet", BALANCE: "Solde", LATE_FEE: "Frais de retard" };
const FILTERS: [string, string][] = [
  ["", "Tous"],
  ["SUCCEEDED", "Payés"],
  ["PENDING", "En attente"],
  ["REFUNDED", "Remboursés"],
  ["PARTIALLY_REFUNDED", "Remb. partiels"],
  ["FAILED", "Échoués"],
];

export default function Payments() {
  const qc = useQueryClient();
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [refund, setRefund] = useState<Row | null>(null);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "payments", status, search, page],
    queryFn: () => api.get<{ total: number; page: number; pageSize: number; items: Row[]; summary: { collectedCents: number; refundedCents: number; depositsCents: number; depositsKeptCents: number; outstandingCents: number } }>(`/admin/payments${qs({ status, search, page })}`),
    placeholderData: keepPreviousData,
  });
  const doRefund = useMutation({
    mutationFn: () => api.post(`/admin/payments/${refund!.id}/refund`, { amountCents: toCents(amount), reason: reason || undefined }),
    onSuccess: () => {
      toast.success(refund?.provider === "STRIPE" ? "Remboursement envoyé à Stripe. La cliente sera avisée dès sa confirmation." : "Remboursement enregistré, la cliente a été avisée.");
      setRefund(null);
      qc.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: onAdminError,
  });

  const online = !!useSettings().data?.payments.onlineEnabled;
  return (
    <div>
      <AdminTitle title="Paiements" subtitle="Historique des transactions, soldes et remboursements." />
      <div className="mb-6 grid gap-4 grid-cols-2 lg:grid-cols-4 [&>*]:min-w-0">
        <StatCard tone="ink" icon={CircleDollarSign} label="Encaissé (net)" value={money((data?.summary.collectedCents ?? 0) - (data?.summary.refundedCents ?? 0), "fr")} hint={`Brut : ${money(data?.summary.collectedCents ?? 0, "fr")}`} />
        <StatCard icon={PiggyBank} label="Dépôts encaissés" value={money(data?.summary.depositsCents ?? 0, "fr")} hint={`Dont ${money(data?.summary.depositsKeptCents ?? 0, "fr")} conservés (annulations, absences)`} />
        <StatCard tone="pink" icon={Hourglass} label="Soldes à percevoir" value={money(data?.summary.outstandingCents ?? 0, "fr")} hint="Rendez-vous en attente, confirmés et complétés" />
        <StatCard icon={Undo2} label="Remboursé" value={money(data?.summary.refundedCents ?? 0, "fr")} />
      </div>
      <div className="mb-4 rounded-2xl bg-blush-soft p-4 text-sm text-ink/80">
        {online
          ? "Les paiements par carte (Stripe) s'ajoutent automatiquement. Les paiements reçus hors ligne (Interac, comptant, terminal) s'enregistrent depuis la fiche du rendez-vous. Un reçu PDF est envoyé dans les deux cas."
          : "Paiement en ligne par carte : non configuré (voir Paramètres › Paiements). Enregistrez les dépôts et soldes reçus (Interac, comptant, terminal) depuis la fiche du rendez-vous : un reçu PDF est envoyé automatiquement."}
      </div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute top-1/2 left-4 size-4 -translate-y-1/2 text-mauve" />
          <Input className="pl-11" placeholder="Cliente, courriel, référence, n° de reçu…" value={search} onChange={(e) => (setSearch(e.target.value), setPage(1))} />
        </div>
      </div>
      <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map(([v, l]) => (
          <button key={v} onClick={() => (setStatus(v), setPage(1))} className={clsx("h-9 shrink-0 rounded-full px-4 text-sm font-semibold", status === v ? "bg-ink text-white" : "bg-white text-ink/70 ring-1 ring-line")}>
            {l}
          </button>
        ))}
      </div>
      {isLoading ? (
        <PageLoader />
      ) : !data?.items.length ? (
        <EmptyState title="Aucune transaction" />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="border-b border-line bg-sand/40 text-left text-xs text-mauve uppercase">
              <tr>
                <th className="px-5 py-3">Date</th>
                <th className="px-5 py-3">Cliente</th>
                <th className="px-5 py-3">Rendez-vous</th>
                <th className="px-5 py-3">Type / mode</th>
                <th className="px-5 py-3">Statut</th>
                <th className="px-5 py-3 text-right">Montant</th>
                <th className="px-5 py-3 text-right">Solde rdv</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.items.map((p) => (
                <tr key={p.id} className="hover:bg-blush-soft/30">
                  <td className="px-5 py-3">{dateShort(p.paidAt ?? p.createdAt, "fr")}</td>
                  <td className="px-5 py-3">
                    <Link to={`/admin/customers/${p.customer.id}`} className="font-semibold hover:underline">
                      {p.customer.fullName}
                    </Link>
                  </td>
                  <td className="px-5 py-3">
                    <Link to={`/admin/appointments?ref=${p.reference}`} className="hover:underline">
                      {p.serviceName}
                    </Link>
                    <span className="block text-xs text-mauve">{p.reference}</span>
                  </td>
                  <td className="px-5 py-3">
                    {KIND[p.kind]}
                    <span className="block text-xs text-mauve">
                      {p.methodDescription} {p.provider === "STRIPE" && <Badge tone="mauve">Stripe</Badge>}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <PaymentBadge status={p.status} />
                    {p.refundedCents > 0 && <span className="block text-xs text-mauve">−{money(p.refundedCents, "fr")}</span>}
                  </td>
                  <td className="px-5 py-3 text-right font-semibold">{money(p.amountCents, "fr")}</td>
                  <td className="px-5 py-3 text-right">{p.balanceCents ? money(p.balanceCents, "fr") : "—"}</td>
                  <td className="px-5 py-3 text-right whitespace-nowrap">
                    {p.receiptNumber && (
                      <a href={`/api/booking/receipts/${p.receiptNumber}`} target="_blank" rel="noreferrer" className="mr-3 text-xs font-semibold underline">
                        Reçu
                      </a>
                    )}
                    {(p.status === "SUCCEEDED" || p.status === "PARTIALLY_REFUNDED") && (
                      <button
                        onClick={() => (setRefund(p), setAmount(dollars(p.amountCents - p.refundedCents)), setReason(""))}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-danger hover:underline"
                      >
                        <RotateCcw className="size-3.5" /> Rembourser
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && <Pagination page={page} pageSize={data.pageSize} total={data.total} onChange={setPage} />}

      <ConfirmDialog open={!!refund} onClose={() => setRefund(null)} danger title="Rembourser ce paiement" confirmLabel="Confirmer le remboursement" loading={doRefund.isPending} onConfirm={() => doRefund.mutate()}>
        <p className="mb-4">
          {refund?.provider === "IN_PERSON"
            ? "Ce paiement a été reçu hors ligne : remettez l'argent à la cliente (Interac ou comptant), puis confirmez ici pour l'enregistrer. La cliente reçoit un courriel de confirmation."
            : "Le remboursement sera effectué par Stripe sur la carte de la cliente."}
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={`Montant ($) — max ${refund ? dollars(refund.amountCents - refund.refundedCents) : ""}`}>
            <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <Field label="Raison">
            <Input value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
        </div>
      </ConfirmDialog>
    </div>
  );
}
