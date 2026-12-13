import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { CalendarDays, Check, ChevronLeft, ChevronRight, CircleDollarSign, List, Mail, Phone, Search, UserX, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { AdminTitle, Pagination } from "../../components/admin/AdminLayout";
import { PaymentsList, PriceBreakdown } from "../../components/AppointmentDetails";
import { Badge, Button, ConfirmDialog, EmptyState, Field, Input, Modal, PageLoader, Select, StatusBadge, Textarea } from "../../components/ui";
import { api, qs } from "../../lib/api";
import { dollars, onAdminError, STATUS_FR, toCents } from "../../lib/admin";
import { dateLong, dateShort, duration, hmInTz, money, monthLabel, time, ymd, zonedToIso } from "../../lib/format";
import { useCategories, useSettings } from "../../lib/hooks";
import type { Appointment, Paged } from "../../lib/types";

const STATUSES = ["REQUESTED", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"] as const;

function addMonths(ym: string, n: number) {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function CalendarView({ onOpen }: { onOpen: (ref: string) => void }) {
  const [month, setMonth] = useState(ymd(new Date()).slice(0, 7));
  const from = zonedToIso(`${month}-01`, "00:00");
  const to = zonedToIso(`${addMonths(month, 1)}-01`, "00:00");
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "appointments", "calendar", month],
    queryFn: () => api.get<Paged<Appointment>>(`/admin/appointments${qs({ from, to, pageSize: 500, sort: "asc" })}`),
  });
  const days = useMemo(() => {
    const [y, m] = month.split("-").map(Number);
    const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const offset = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
    return [...Array.from({ length: offset }, () => null), ...Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)];
  }, [month]);
  const byDay = useMemo(() => {
    const map = new Map<string, Appointment[]>();
    for (const a of data?.items ?? []) {
      if (a.status === "CANCELLED") continue;
      const k = ymd(a.startAt);
      map.set(k, [...(map.get(k) ?? []), a]);
    }
    return map;
  }, [data]);
  const today = ymd(new Date());
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-line p-4">
        <button onClick={() => setMonth(addMonths(month, -1))} className="rounded-full p-2 hover:bg-sand" aria-label="Mois précédent">
          <ChevronLeft className="size-5" />
        </button>
        <p className="font-display text-xl capitalize">{monthLabel(month, "fr")}</p>
        <button onClick={() => setMonth(addMonths(month, 1))} className="rounded-full p-2 hover:bg-sand" aria-label="Mois suivant">
          <ChevronRight className="size-5" />
        </button>
      </div>
      <div className="grid grid-cols-7 border-b border-line bg-sand/40 text-center text-xs font-semibold text-mauve uppercase">
        {["lun", "mar", "mer", "jeu", "ven", "sam", "dim"].map((d) => (
          <div key={d} className="py-2">
            {d}
          </div>
        ))}
      </div>
      {isLoading ? (
        <PageLoader />
      ) : (
        <div className="grid grid-cols-7">
          {days.map((d, i) => (
            <div key={d ?? `e${i}`} className={clsx("min-h-24 border-r border-b border-line p-1.5 sm:min-h-32", !d && "bg-sand/30", d === today && "bg-blush-soft/60")}>
              {d && (
                <>
                  <p className={clsx("mb-1 text-xs font-semibold", d === today ? "text-pink-deep" : "text-mauve")}>{Number(d.slice(8))}</p>
                  <div className="space-y-1">
                    {(byDay.get(d) ?? []).map((a) => (
                      <button
                        key={a.id}
                        onClick={() => onOpen(a.reference)}
                        className={clsx(
                          "block w-full truncate rounded-lg px-1.5 py-1 text-left text-[11px] font-semibold transition hover:opacity-80",
                          a.status === "CONFIRMED" ? "bg-success/15 text-success" : a.status === "REQUESTED" ? "bg-warning/15 text-warning" : a.status === "COMPLETED" ? "bg-ink text-white" : "bg-danger/10 text-danger",
                        )}
                      >
                        {time(a.startAt, "fr")} {a.customer.fullName.split(" ")[0]}
                        <span className="hidden font-normal sm:inline"> · {a.serviceNameFr}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AppointmentDrawer({ reference, onClose }: { reference: string; onClose: () => void }) {
  const qc = useQueryClient();
  const { data: s } = useSettings();
  const { data: a, isLoading } = useQuery({ queryKey: ["admin", "appointment", reference], queryFn: () => api.get<Appointment>(`/admin/appointments/${reference}`) });
  const [dialog, setDialog] = useState<null | "cancel" | "complete" | "pay" | "reschedule" | "noshow">(null);
  const [reason, setReason] = useState("");
  const [lateTier, setLateTier] = useState<string>("");
  const [pay, setPay] = useState({ amount: "", kind: "DEPOSIT", method: "Virement Interac" });
  const [resched, setResched] = useState({ date: "", time: "" });
  const [notes, setNotes] = useState<string | null>(null);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin"] });
  };
  const action = useMutation({
    mutationFn: ({ path, body }: { path: string; body?: Record<string, unknown> }) => api.post(`/admin/appointments/${reference}/${path}`, body ?? {}),
    onSuccess: (_d, v) => {
      toast.success(
        { confirm: "Rendez-vous confirmé, la cliente a reçu un courriel.", cancel: "Rendez-vous annulé.", complete: "Rendez-vous complété, étampe ajoutée.", "no-show": "Marqué comme absence.", payments: "Paiement enregistré, reçu envoyé.", reschedule: "Rendez-vous déplacé, la cliente a été avisée." }[v.path] ?? "OK",
      );
      setDialog(null);
      refresh();
    },
    onError: onAdminError,
  });
  const saveNotes = useMutation({
    mutationFn: () => api.patch(`/admin/appointments/${reference}/notes`, { notes: notes || null }),
    onSuccess: () => {
      toast.success("Notes enregistrées.");
      setNotes(null);
      refresh();
    },
    onError: onAdminError,
  });

  useEffect(() => {
    if (a && dialog === "pay") setPay((p) => ({ ...p, amount: dollars(a.balanceCents === a.totalCents + a.lateFeeCents && a.paidCents === 0 ? Math.min(a.depositCents || a.balanceCents, a.balanceCents) : a.balanceCents), kind: a.paidCents === 0 ? "DEPOSIT" : "BALANCE" }));
    if (a && dialog === "reschedule") setResched({ date: ymd(a.startAt), time: hmInTz(a.startAt) });
  }, [dialog, a]);

  const active = a && ["REQUESTED", "PENDING_PAYMENT", "CONFIRMED"].includes(a.status);

  return (
    <Modal open onClose={onClose} size="lg" side="right" title={a ? <span className="flex items-center gap-3">{a.reference} <StatusBadge status={a.status} /></span> : "…"}>
      {isLoading || !a ? (
        <PageLoader />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-3xl bg-sand/50 p-5">
              <p className="eyebrow mb-2">Service</p>
              <p className="font-display text-2xl">{a.serviceNameFr}</p>
              {a.options.length > 0 && <p className="text-sm text-mauve">{a.options.map((o) => `${o.groupNameFr} : ${o.nameFr}`).join(" · ")}</p>}
              <p className="mt-3 text-sm capitalize">{dateLong(a.startAt, "fr")}</p>
              <p className="text-sm font-semibold">
                {time(a.startAt, "fr")} – {time(a.endAt, "fr")} ({duration(Math.round((+new Date(a.endAt) - +new Date(a.startAt)) / 60000), "fr")})
              </p>
            </div>
            <div className="rounded-3xl bg-blush-soft p-5">
              <p className="eyebrow mb-2">Cliente / client</p>
              <Link to={`/admin/customers/${a.customer.id}`} className="font-display text-2xl hover:underline" onClick={onClose}>
                {a.customer.fullName}
              </Link>
              <p className="mt-2 flex items-center gap-2 text-sm">
                <Phone className="size-4 text-mauve" /> <a href={`tel:${a.customer.phone.replace(/[^\d+]/g, "")}`}>{a.customer.phone}</a>
              </p>
              <p className="flex items-center gap-2 text-sm">
                <Mail className="size-4 text-mauve" /> <a href={`mailto:${a.customer.email}`}>{a.customer.email}</a>
              </p>
              <p className="mt-2 text-xs text-mauve">
                {a.customerCompletedVisits} visite(s) complétée(s) · {a.loyaltyStamps} étampe(s) · {a.loyaltyRewards} récompense(s)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {(a.status === "REQUESTED" || a.status === "PENDING_PAYMENT") && (
              <Button size="sm" onClick={() => action.mutate({ path: "confirm" })} loading={action.isPending}>
                <Check className="size-4" /> Confirmer
              </Button>
            )}
            {a.balanceCents > 0 && !["CANCELLED", "EXPIRED"].includes(a.status) && (
              <Button size="sm" variant="pink" onClick={() => setDialog("pay")}>
                <CircleDollarSign className="size-4" /> Enregistrer un paiement
              </Button>
            )}
            {a.status === "CONFIRMED" && (
              <Button size="sm" variant="outline" onClick={() => setDialog("complete")}>
                <Check className="size-4" /> Marquer complété
              </Button>
            )}
            {active && (
              <Button size="sm" variant="outline" onClick={() => setDialog("reschedule")}>
                <CalendarDays className="size-4" /> Déplacer
              </Button>
            )}
            {(a.status === "CONFIRMED" || a.status === "REQUESTED") && (
              <Button size="sm" variant="outline" onClick={() => setDialog("noshow")}>
                <UserX className="size-4" /> Absence
              </Button>
            )}
            {active && (
              <Button size="sm" variant="ghost" className="text-danger hover:bg-danger/10" onClick={() => setDialog("cancel")}>
                <X className="size-4" /> Annuler
              </Button>
            )}
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <p className="eyebrow mb-3">Prix</p>
              <PriceBreakdown a={a} />
            </div>
            <div>
              <p className="eyebrow mb-3">Paiements</p>
              <PaymentsList a={a} />
            </div>
          </div>

          <div>
            <p className="eyebrow mb-2">Notes du rendez-vous</p>
            <Textarea value={notes ?? a.notes ?? ""} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="Préférences, longueur, couleur des mèches…" />
            {notes !== null && (
              <Button size="sm" className="mt-2" onClick={() => saveNotes.mutate()} loading={saveNotes.isPending}>
                Enregistrer les notes
              </Button>
            )}
          </div>
          {a.cancelledAt && (
            <p className="rounded-2xl bg-danger/5 p-4 text-sm text-danger">
              Annulé le {dateShort(a.cancelledAt, "fr")} par {a.cancelledBy === "admin" ? "l'administration" : a.cancelledBy === "customer" ? "la cliente" : "le système"}
              {a.cancelReason ? ` — « ${a.cancelReason} »` : ""}
            </p>
          )}
        </div>
      )}

      <ConfirmDialog
        open={dialog === "cancel"}
        onClose={() => setDialog(null)}
        danger
        title="Annuler ce rendez-vous?"
        confirmLabel="Annuler le rendez-vous"
        loading={action.isPending}
        onConfirm={() => action.mutate({ path: "cancel", body: { reason: reason || undefined } })}
      >
        <p>La cliente recevra un courriel d'annulation. Le dépôt reste non remboursable (vous pouvez rembourser manuellement dans Paiements si vous le souhaitez).</p>
        <Field label="Raison (visible par la cliente)" className="mt-4">
          <Input value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </ConfirmDialog>

      <ConfirmDialog
        open={dialog === "noshow"}
        onClose={() => setDialog(null)}
        danger
        title="Marquer comme absence?"
        loading={action.isPending}
        onConfirm={() => action.mutate({ path: "no-show" })}
      >
        Le rendez-vous sera marqué « Absence ». Le dépôt est conservé.
      </ConfirmDialog>

      <ConfirmDialog
        open={dialog === "complete"}
        onClose={() => setDialog(null)}
        title="Marquer comme complété"
        loading={action.isPending}
        onConfirm={() => action.mutate({ path: "complete", body: { lateTierMinutes: lateTier ? Number(lateTier) : null } })}
      >
        <p>Une étampe fidélité sera ajoutée à la carte de la cliente.</p>
        <Field label="Retard" className="mt-4">
          <Select value={lateTier} onChange={(e) => setLateTier(e.target.value)}>
            <option value="">Aucun retard</option>
            {s?.payments.lateFeeTiers.map((tier) => (
              <option key={tier.minutes} value={tier.minutes}>
                {tier.minutes} min et plus — {money(tier.feeCents, "fr")}
              </option>
            ))}
          </Select>
        </Field>
      </ConfirmDialog>

      <ConfirmDialog
        open={dialog === "pay"}
        onClose={() => setDialog(null)}
        title="Enregistrer un paiement reçu"
        confirmLabel="Enregistrer et envoyer le reçu"
        loading={action.isPending}
        onConfirm={() => action.mutate({ path: "payments", body: { amountCents: toCents(pay.amount), kind: pay.kind, method: pay.method } })}
      >
        <p className="mb-4">Pour un paiement reçu hors du site (Interac, comptant, terminal). Un reçu PDF numéroté est créé et envoyé par courriel. Une réservation en attente devient confirmée.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Montant ($)">
            <Input inputMode="decimal" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} />
          </Field>
          <Field label="Type">
            <Select value={pay.kind} onChange={(e) => setPay({ ...pay, kind: e.target.value })}>
              <option value="DEPOSIT">Dépôt</option>
              <option value="BALANCE">Solde</option>
              <option value="FULL">Paiement complet</option>
              <option value="LATE_FEE">Frais de retard</option>
            </Select>
          </Field>
          <Field label="Mode de paiement" className="sm:col-span-2">
            <Select value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value })}>
              <option>Virement Interac</option>
              <option>Comptant</option>
              <option>Carte (terminal)</option>
              <option>Autre</option>
            </Select>
          </Field>
        </div>
      </ConfirmDialog>

      <ConfirmDialog
        open={dialog === "reschedule"}
        onClose={() => setDialog(null)}
        title="Déplacer le rendez-vous"
        loading={action.isPending}
        onConfirm={() => action.mutate({ path: "reschedule", body: { startAt: zonedToIso(resched.date, resched.time) } })}
      >
        <p className="mb-4">En tant qu'administratrice, vous pouvez choisir n'importe quelle heure. Les chevauchements restent bloqués.</p>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date">
            <Input type="date" value={resched.date} onChange={(e) => setResched({ ...resched, date: e.target.value })} />
          </Field>
          <Field label="Heure">
            <Input type="time" step={900} value={resched.time} onChange={(e) => setResched({ ...resched, time: e.target.value })} />
          </Field>
        </div>
      </ConfirmDialog>
    </Modal>
  );
}

function NewAppointment({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const { data: cats } = useCategories();
  const services = (cats ?? []).flatMap((c) => c.services ?? []);
  const [f, setF] = useState({ serviceId: "", optionIds: [] as string[], date: ymd(new Date()), time: "10:00", status: "REQUESTED", fullName: "", email: "", phone: "", notes: "" });
  const svc = services.find((s) => s.id === f.serviceId);
  const m = useMutation({
    mutationFn: () =>
      api.post<{ reference: string }>("/admin/appointments", {
        serviceId: f.serviceId,
        optionIds: f.optionIds,
        startAt: zonedToIso(f.date, f.time),
        status: f.status,
        notes: f.notes,
        customer: { fullName: f.fullName, email: f.email, phone: f.phone, locale: "fr" },
      }),
    onSuccess: (r) => {
      toast.success(`Rendez-vous ${r.reference} créé. La cliente a reçu un courriel.`);
      qc.invalidateQueries({ queryKey: ["admin"] });
      onClose();
    },
    onError: onAdminError,
  });
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="Nouveau rendez-vous"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Annuler
          </Button>
          <Button onClick={() => m.mutate()} loading={m.isPending} disabled={!f.serviceId || !f.fullName || !f.email || !f.phone}>
            Créer le rendez-vous
          </Button>
        </>
      }
    >
      <p className="mb-5 text-sm text-mauve">Pour une réservation reçue par DM ou téléphone. Les heures d'ouverture ne s'appliquent pas, mais les chevauchements sont bloqués.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Service" className="sm:col-span-2">
          <Select value={f.serviceId} onChange={(e) => setF({ ...f, serviceId: e.target.value, optionIds: [] })}>
            <option value="">Choisir…</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nameFr} — {money(s.basePriceCents, "fr")}
              </option>
            ))}
          </Select>
        </Field>
        {svc?.optionGroups.map((g) => (
          <Field key={g.id} label={g.nameFr} className="sm:col-span-2">
            <div className="flex flex-wrap gap-2">
              {g.options.map((o) => {
                const on = f.optionIds.includes(o.id);
                return (
                  <button
                    type="button"
                    key={o.id}
                    onClick={() => {
                      const others = g.kind === "ADDON" ? f.optionIds : f.optionIds.filter((id) => !g.options.some((x) => x.id === id));
                      setF({ ...f, optionIds: on ? f.optionIds.filter((x) => x !== o.id) : [...others, o.id] });
                    }}
                    className={clsx("rounded-full px-4 py-2 text-sm font-semibold ring-1", on ? "bg-ink text-white ring-ink" : "bg-white ring-line")}
                  >
                    {o.nameFr} {o.priceCents != null ? `· ${money(o.priceCents, "fr")}` : o.priceDeltaCents ? `+${money(o.priceDeltaCents, "fr")}` : ""}
                  </button>
                );
              })}
            </div>
          </Field>
        ))}
        <Field label="Date">
          <Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
        </Field>
        <Field label="Heure">
          <Input type="time" step={900} value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} />
        </Field>
        <Field label="Nom complet">
          <Input value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} />
        </Field>
        <Field label="Téléphone">
          <Input type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
        </Field>
        <Field label="Courriel" className="sm:col-span-2">
          <Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        </Field>
        <Field label="Statut" className="sm:col-span-2">
          <Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
            <option value="REQUESTED">En attente du dépôt</option>
            <option value="CONFIRMED">Confirmé (dépôt déjà reçu ou non requis)</option>
          </Select>
        </Field>
        <Field label="Notes" className="sm:col-span-2">
          <Textarea rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
        </Field>
      </div>
    </Modal>
  );
}

export default function Appointments() {
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState<"list" | "calendar">("list");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const status = params.get("status") ?? "";
  const ref = params.get("ref");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "appointments", status, search, page, from, to],
    queryFn: () =>
      api.get<Paged<Appointment>>(
        `/admin/appointments${qs({ status, search, page, from: from ? zonedToIso(from, "00:00") : undefined, to: to ? zonedToIso(to, "23:59") : undefined })}`,
      ),
    placeholderData: keepPreviousData,
  });
  const set = (k: string, v: string | null) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v);
    else p.delete(k);
    setParams(p, { replace: true });
  };

  return (
    <div>
      <AdminTitle
        title="Rendez-vous"
        subtitle="Confirmez, déplacez, complétez et encaissez."
        actions={
          <>
            <div className="flex rounded-full bg-white p-1 ring-1 ring-line">
              <button onClick={() => setView("list")} className={clsx("flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold", view === "list" && "bg-ink text-white")}>
                <List className="size-4" /> Liste
              </button>
              <button onClick={() => setView("calendar")} className={clsx("flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold", view === "calendar" && "bg-ink text-white")}>
                <CalendarDays className="size-4" /> Calendrier
              </button>
            </div>
            <Button variant="pink" onClick={() => set("new", "1")}>
              + Nouveau
            </Button>
          </>
        }
      />

      {view === "calendar" ? (
        <CalendarView onOpen={(r) => set("ref", r)} />
      ) : (
        <>
          <div className="mb-4 flex flex-col gap-3 lg:flex-row">
            <div className="relative flex-1">
              <Search className="absolute top-1/2 left-4 size-4 -translate-y-1/2 text-mauve" />
              <Input placeholder="Nom, courriel, téléphone, référence, service…" value={search} onChange={(e) => (setSearch(e.target.value), setPage(1))} className="pl-11" />
            </div>
            <div className="flex gap-2">
              <Input type="date" value={from} onChange={(e) => (setFrom(e.target.value), setPage(1))} className="w-40" aria-label="Du" />
              <Input type="date" value={to} onChange={(e) => (setTo(e.target.value), setPage(1))} className="w-40" aria-label="Au" />
            </div>
          </div>
          <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
            {["", ...STATUSES].map((s) => (
              <button
                key={s || "all"}
                onClick={() => (set("status", s || null), setPage(1))}
                className={clsx("h-9 shrink-0 rounded-full px-4 text-sm font-semibold transition", status === s ? "bg-ink text-white" : "bg-white text-ink/70 ring-1 ring-line")}
              >
                {s ? STATUS_FR[s] : "Tous"}
              </button>
            ))}
          </div>
          {isLoading ? (
            <PageLoader />
          ) : !data?.items.length ? (
            <EmptyState title="Aucun rendez-vous" text="Aucun résultat pour ces filtres." />
          ) : (
            <div className="card overflow-hidden">
              <div className="hidden grid-cols-[1.2fr_1.4fr_1.2fr_0.9fr_0.9fr] gap-4 border-b border-line bg-sand/40 px-5 py-3 text-xs font-semibold text-mauve uppercase md:grid">
                <span>Date</span>
                <span>Cliente</span>
                <span>Service</span>
                <span>Statut</span>
                <span className="text-right">Payé / total</span>
              </div>
              <ul className="divide-y divide-line">
                {data.items.map((a) => (
                  <li key={a.id}>
                    <button onClick={() => set("ref", a.reference)} className="grid w-full gap-1 px-5 py-4 text-left transition hover:bg-blush-soft/40 md:grid-cols-[1.2fr_1.4fr_1.2fr_0.9fr_0.9fr] md:items-center md:gap-4">
                      <span>
                        <span className="block font-semibold capitalize">{dateShort(a.startAt, "fr")}</span>
                        <span className="text-sm text-mauve">{time(a.startAt, "fr")}</span>
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{a.customer.fullName}</span>
                        <span className="block truncate text-sm text-mauve">{a.customer.phone}</span>
                      </span>
                      <span className="truncate text-sm">{a.serviceNameFr}</span>
                      <span>
                        <StatusBadge status={a.status} />
                      </span>
                      <span className="text-sm md:text-right">
                        <span className="font-semibold">{money(a.paidCents, "fr")}</span>
                        <span className="text-mauve"> / {money(a.totalCents + a.lateFeeCents, "fr")}</span>
                        {a.balanceCents > 0 && a.status === "COMPLETED" && (
                          <Badge tone="warning" className="ml-2">
                            solde
                          </Badge>
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {data && <Pagination page={page} pageSize={data.pageSize} total={data.total} onChange={setPage} />}
        </>
      )}

      {ref && <AppointmentDrawer reference={ref} onClose={() => set("ref", null)} />}
      {params.get("new") && <NewAppointment onClose={() => set("new", null)} />}
    </div>
  );
}
