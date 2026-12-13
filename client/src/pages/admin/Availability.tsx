import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarOff, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AdminTitle } from "../../components/admin/AdminLayout";
import { Button, Field, Input, PageLoader, Toggle } from "../../components/ui";
import { api } from "../../lib/api";
import { onAdminError } from "../../lib/admin";
import { dateShort, time, weekdayLong, ymd, zonedToIso } from "../../lib/format";

interface Hours {
  dayOfWeek: number;
  isOpen: boolean;
  openTime: string;
  closeTime: string;
}
interface Blocked {
  id: string;
  startAt: string;
  endAt: string;
  reason: string | null;
}

export default function Availability() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["admin", "availability"], queryFn: () => api.get<{ hours: Hours[]; blocked: Blocked[] }>("/admin/availability") });
  const [hours, setHours] = useState<Hours[]>([]);
  const [block, setBlock] = useState({ startDate: ymd(new Date()), endDate: ymd(new Date()), allDay: true, startTime: "09:00", endTime: "12:00", reason: "" });
  useEffect(() => {
    if (data) setHours([1, 2, 3, 4, 5, 6, 0].map((d) => data.hours.find((h) => h.dayOfWeek === d) ?? { dayOfWeek: d, isOpen: false, openTime: "09:00", closeTime: "18:00" }));
  }, [data]);
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["admin", "availability"] });
    qc.invalidateQueries({ queryKey: ["settings"] });
  };
  const saveHours = useMutation({ mutationFn: () => api.put("/admin/availability/hours", { days: hours }), onSuccess: () => (toast.success("Heures enregistrées."), invalidate()), onError: onAdminError });
  const addBlock = useMutation({
    mutationFn: () => {
      const startAt = zonedToIso(block.startDate, block.allDay ? "00:00" : block.startTime);
      const endDate = block.allDay ? new Date(new Date(`${block.endDate}T12:00:00Z`).getTime() + 86400000).toISOString().slice(0, 10) : block.startDate;
      const endAt = zonedToIso(endDate, block.allDay ? "00:00" : block.endTime);
      return api.post("/admin/availability/blocked", { startAt, endAt, reason: block.reason || null });
    },
    onSuccess: () => (toast.success("Période bloquée."), invalidate()),
    onError: onAdminError,
  });
  const delBlock = useMutation({ mutationFn: (id: string) => api.del(`/admin/availability/blocked/${id}`), onSuccess: () => (toast.success("Débloqué."), invalidate()), onError: onAdminError });

  if (isLoading) return <PageLoader />;
  return (
    <div>
      <AdminTitle title="Disponibilités" subtitle="Heures d'ouverture et journées bloquées (vacances, rendez-vous personnels…)." />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <p className="mb-4 font-display text-2xl">Heures d'ouverture</p>
          <div className="divide-y divide-line">
            {hours.map((h, i) => (
              <div key={h.dayOfWeek} className="flex flex-wrap items-center gap-3 py-3">
                <div className="w-32">
                  <Toggle label={weekdayLong(h.dayOfWeek, "fr")} checked={h.isOpen} onChange={(v) => setHours(hours.map((x, j) => (j === i ? { ...x, isOpen: v } : x)))} />
                </div>
                {h.isOpen ? (
                  <div className="flex items-center gap-2">
                    <Input type="time" step={900} value={h.openTime} onChange={(e) => setHours(hours.map((x, j) => (j === i ? { ...x, openTime: e.target.value } : x)))} className="h-10 w-32" />
                    <span className="text-mauve">à</span>
                    <Input type="time" step={900} value={h.closeTime} onChange={(e) => setHours(hours.map((x, j) => (j === i ? { ...x, closeTime: e.target.value } : x)))} className="h-10 w-32" />
                  </div>
                ) : (
                  <span className="text-sm text-mauve">Fermé</span>
                )}
              </div>
            ))}
          </div>
          <Button className="mt-4" onClick={() => saveHours.mutate()} loading={saveHours.isPending}>
            Enregistrer les heures
          </Button>
          <p className="mt-4 text-xs text-mauve">Intervalle des créneaux, préavis minimum et réservation à l'avance : voir Paramètres → Réservations.</p>
        </div>

        <div className="space-y-6">
          <div className="card p-6">
            <p className="mb-4 font-display text-2xl">Bloquer une période</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Du">
                <Input type="date" value={block.startDate} onChange={(e) => setBlock({ ...block, startDate: e.target.value, endDate: e.target.value > block.endDate ? e.target.value : block.endDate })} />
              </Field>
              {block.allDay ? (
                <Field label="Au (inclus)">
                  <Input type="date" min={block.startDate} value={block.endDate} onChange={(e) => setBlock({ ...block, endDate: e.target.value })} />
                </Field>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Field label="De">
                    <Input type="time" step={900} value={block.startTime} onChange={(e) => setBlock({ ...block, startTime: e.target.value })} />
                  </Field>
                  <Field label="À">
                    <Input type="time" step={900} value={block.endTime} onChange={(e) => setBlock({ ...block, endTime: e.target.value })} />
                  </Field>
                </div>
              )}
              <div className="sm:col-span-2">
                <Toggle label="Journée(s) complète(s)" checked={block.allDay} onChange={(v) => setBlock({ ...block, allDay: v })} />
              </div>
              <Field label="Raison (privée)" className="sm:col-span-2">
                <Input value={block.reason} onChange={(e) => setBlock({ ...block, reason: e.target.value })} placeholder="Vacances, formation…" />
              </Field>
            </div>
            <Button className="mt-4" variant="pink" onClick={() => addBlock.mutate()} loading={addBlock.isPending}>
              <CalendarOff className="size-4" /> Bloquer
            </Button>
          </div>
          <div className="card p-6">
            <p className="mb-3 font-display text-xl">Périodes bloquées à venir</p>
            {data?.blocked.length ? (
              <ul className="divide-y divide-line">
                {data.blocked.map((b) => (
                  <li key={b.id} className="flex items-center gap-3 py-3 text-sm">
                    <div className="flex-1">
                      <p className="font-semibold">
                        {dateShort(b.startAt, "fr")} {time(b.startAt, "fr")} → {dateShort(b.endAt, "fr")} {time(b.endAt, "fr")}
                      </p>
                      {b.reason && <p className="text-mauve">{b.reason}</p>}
                    </div>
                    <button onClick={() => delBlock.mutate(b.id)} className="rounded-full p-2 text-mauve hover:bg-danger/10 hover:text-danger" aria-label="Débloquer">
                      <Trash2 className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-mauve">Aucune période bloquée.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
