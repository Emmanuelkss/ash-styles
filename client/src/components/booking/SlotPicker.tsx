import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { useI18n } from "../../i18n";
import { api, qs } from "../../lib/api";
import { duration as fmtDuration, monthLabel, time, weekdayShort, ymd } from "../../lib/format";
import { Skeleton, Spinner } from "../ui";

interface MonthData {
  durationMinutes: number;
  days: { date: string; available: boolean; slots: number }[];
}

function addMonths(ym: string, n: number) {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Calendar + time slots. Only shows real availability from the server. */
export function SlotPicker({
  serviceId,
  optionIds,
  value,
  onChange,
  excludeAppointmentId,
}: {
  serviceId: string;
  optionIds: string[];
  value: string | null;
  onChange: (iso: string | null) => void;
  excludeAppointmentId?: string;
}) {
  const { t, lang } = useI18n();
  const today = ymd(new Date());
  const [month, setMonth] = useState(today.slice(0, 7));
  const [date, setDate] = useState<string | null>(value ? ymd(value) : null);
  const key = optionIds.join(",");

  const monthQ = useQuery({
    queryKey: ["avail-month", serviceId, key, month, excludeAppointmentId],
    queryFn: () => api.get<MonthData>(`/booking/availability/month${qs({ serviceId, optionIds, month, exclude: excludeAppointmentId })}`),
  });
  const dayQ = useQuery({
    queryKey: ["avail-day", serviceId, key, date, excludeAppointmentId],
    queryFn: () => api.get<{ slots: string[]; durationMinutes: number }>(`/booking/availability/day${qs({ serviceId, optionIds, date, exclude: excludeAppointmentId })}`),
    enabled: !!date,
  });

  const grid = useMemo(() => {
    const [y, m] = month.split("-").map(Number);
    const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
    const offset = (first + 6) % 7; // Monday first
    const days = monthQ.data?.days ?? [];
    return [...Array.from({ length: offset }, () => null), ...days];
  }, [month, monthQ.data]);

  const hasAny = monthQ.data?.days.some((d) => d.available);
  const slots = dayQ.data?.slots ?? [];
  const periods = [
    { label: lang === "fr" ? "Matin" : "Morning", items: slots.filter((s) => Number(time(s, "fr").slice(0, 2)) < 12) },
    { label: lang === "fr" ? "Après-midi" : "Afternoon", items: slots.filter((s) => Number(time(s, "fr").slice(0, 2)) >= 12) },
  ].filter((p) => p.items.length);

  return (
    <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
      <div className="rounded-3xl bg-white p-5 ring-1 ring-line sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setMonth(addMonths(month, -1))}
            disabled={month <= today.slice(0, 7)}
            className="rounded-full p-2 transition hover:bg-sand disabled:opacity-30"
            aria-label="Previous month"
          >
            <ChevronLeft className="size-5" />
          </button>
          <p className="font-display text-xl capitalize">{monthLabel(month, lang)}</p>
          <button type="button" onClick={() => setMonth(addMonths(month, 1))} className="rounded-full p-2 transition hover:bg-sand" aria-label="Next month">
            <ChevronRight className="size-5" />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-mauve uppercase">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <div key={d} className="py-2">
              {weekdayShort(d, lang).replace(".", "")}
            </div>
          ))}
        </div>
        {monthQ.isLoading ? (
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: 35 }).map((_, i) => (
              <Skeleton key={i} className="aspect-square" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-7 gap-1">
            {grid.map((d, i) =>
              d ? (
                <button
                  type="button"
                  key={d.date}
                  disabled={!d.available}
                  data-available={d.available ? "true" : undefined}
                  onClick={() => {
                    setDate(d.date);
                    onChange(null);
                  }}
                  className={clsx(
                    "relative flex aspect-square flex-col items-center justify-center rounded-2xl text-sm font-semibold transition",
                    date === d.date ? "bg-ink text-white shadow-soft" : d.available ? "bg-blush-soft text-ink hover:bg-blush" : "text-ink/25",
                    d.date === today && date !== d.date && "ring-1 ring-pink",
                  )}
                  aria-label={d.date}
                  aria-pressed={date === d.date}
                >
                  {Number(d.date.slice(8))}
                  {d.available && <span className={clsx("mt-0.5 size-1 rounded-full", date === d.date ? "bg-pink" : "bg-mauve/50")} />}
                </button>
              ) : (
                <div key={`e${i}`} />
              ),
            )}
          </div>
        )}
        {!monthQ.isLoading && !hasAny && <p className="mt-4 text-center text-sm text-mauve">{t("booking.noSlotsMonth")}</p>}
      </div>

      <div className="rounded-3xl bg-white p-5 ring-1 ring-line sm:p-6">
        <p className="mb-1 font-display text-xl">{t("booking.pickTime")}</p>
        {monthQ.data && <p className="mb-4 text-xs text-mauve">{t("booking.durationHint", { d: fmtDuration(monthQ.data.durationMinutes, lang) })}</p>}
        {!date ? (
          <p className="rounded-2xl bg-sand/60 p-5 text-sm text-mauve">{t("booking.selectDateFirst")}</p>
        ) : dayQ.isLoading ? (
          <div className="flex justify-center py-10">
            <Spinner />
          </div>
        ) : slots.length === 0 ? (
          <p className="rounded-2xl bg-sand/60 p-5 text-sm text-mauve">{t("booking.noSlots")}</p>
        ) : (
          <div className="space-y-5">
            {periods.map((p) => (
              <div key={p.label}>
                <p className="eyebrow mb-2">{p.label}</p>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-3">
                  {p.items.map((s) => (
                    <button
                      type="button"
                      key={s}
                      data-slot={s}
                      onClick={() => onChange(s)}
                      className={clsx(
                        "h-11 rounded-xl text-sm font-semibold ring-1 transition",
                        value === s ? "bg-pink text-ink ring-pink shadow-glow" : "bg-white text-ink ring-line hover:ring-ink/40",
                      )}
                      aria-pressed={value === s}
                    >
                      {time(s, lang)}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
