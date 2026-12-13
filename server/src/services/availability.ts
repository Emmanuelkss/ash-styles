import type { BusinessSettings, Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { addDaysToDateString, dayOfWeek, zonedDateString, zonedDateTime } from "../lib/time.js";

type Db = PrismaClient | Prisma.TransactionClient;

export interface Interval {
  start: Date;
  end: Date;
}

export interface DayHours {
  isOpen: boolean;
  openTime: string;
  closeTime: string;
}

export interface SlotParams {
  date: string; // YYYY-MM-DD, business time zone
  durationMinutes: number;
  hours: DayHours | undefined;
  busy: Interval[]; // existing appointments (already include their buffer) + blocked times
  now: Date;
  settings: Pick<BusinessSettings, "timezone" | "slotIntervalMinutes" | "minNoticeHours" | "maxAdvanceDays" | "bufferMinutes">;
}

const MIN = 60_000;

export function overlaps(a: Interval, b: Interval): boolean {
  return a.start < b.end && b.start < a.end;
}

/** Pure slot computation, unit-tested. Returns slot start times (UTC). */
export function computeSlots(p: SlotParams): Date[] {
  const { settings: s } = p;
  if (!p.hours || !p.hours.isOpen) return [];
  const today = zonedDateString(p.now, s.timezone);
  if (p.date < today) return [];
  if (p.date > addDaysToDateString(today, s.maxAdvanceDays)) return [];

  const open = zonedDateTime(p.date, p.hours.openTime, s.timezone);
  const close = zonedDateTime(p.date, p.hours.closeTime, s.timezone);
  const earliest = new Date(p.now.getTime() + s.minNoticeHours * 60 * MIN);
  const step = Math.max(5, s.slotIntervalMinutes) * MIN;
  const duration = p.durationMinutes * MIN;
  const buffer = s.bufferMinutes * MIN;

  const slots: Date[] = [];
  for (let t = open.getTime(); t + duration <= close.getTime(); t += step) {
    const start = new Date(t);
    if (start < earliest) continue;
    const candidate = { start, end: new Date(t + duration + buffer) };
    if (p.busy.some((b) => overlaps(candidate, b))) continue;
    slots.push(start);
  }
  return slots;
}

/** Appointments and blocked times that occupy the calendar in [from, to). */
export async function loadBusy(db: Db, from: Date, to: Date, bufferMinutes: number, excludeAppointmentId?: string): Promise<Interval[]> {
  const now = new Date();
  const [appointments, blocked] = await Promise.all([
    db.appointment.findMany({
      where: {
        id: excludeAppointmentId ? { not: excludeAppointmentId } : undefined,
        startAt: { lt: to },
        endAt: { gt: new Date(from.getTime() - bufferMinutes * MIN) },
        OR: [{ status: { in: ["REQUESTED", "CONFIRMED", "COMPLETED"] } }, { status: "PENDING_PAYMENT", holdExpiresAt: { gt: now } }],
      },
      select: { startAt: true, endAt: true },
    }),
    db.blockedTime.findMany({ where: { startAt: { lt: to }, endAt: { gt: from } }, select: { startAt: true, endAt: true } }),
  ]);
  return [
    ...appointments.map((a) => ({ start: a.startAt, end: new Date(a.endAt.getTime() + bufferMinutes * MIN) })),
    ...blocked.map((b) => ({ start: b.startAt, end: b.endAt })),
  ];
}

async function hoursByDay(db: Db): Promise<Map<number, DayHours>> {
  const rows = await db.businessHours.findMany();
  return new Map(rows.map((r) => [r.dayOfWeek, r]));
}

export async function slotsForDate(
  date: string,
  durationMinutes: number,
  settings: BusinessSettings,
  opts: { db?: Db; excludeAppointmentId?: string; now?: Date } = {},
): Promise<Date[]> {
  const db = opts.db ?? prisma;
  const hours = (await hoursByDay(db)).get(dayOfWeek(date));
  if (!hours?.isOpen) return [];
  const from = zonedDateTime(date, "00:00", settings.timezone);
  const to = zonedDateTime(addDaysToDateString(date, 1), "00:00", settings.timezone);
  const busy = await loadBusy(db, from, to, settings.bufferMinutes, opts.excludeAppointmentId);
  return computeSlots({ date, durationMinutes, hours, busy, now: opts.now ?? new Date(), settings });
}

/** For the calendar: which days of a month (YYYY-MM) have at least one slot. */
export async function availabilityForMonth(month: string, durationMinutes: number, settings: BusinessSettings, excludeAppointmentId?: string) {
  const first = `${month}-01`;
  const [y, m] = month.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const from = zonedDateTime(first, "00:00", settings.timezone);
  const to = zonedDateTime(addDaysToDateString(first, daysInMonth), "00:00", settings.timezone);
  const [hours, busy] = await Promise.all([hoursByDay(prisma), loadBusy(prisma, from, to, settings.bufferMinutes, excludeAppointmentId)]);
  const now = new Date();
  const days: { date: string; available: boolean; slots: number }[] = [];
  for (let i = 0; i < daysInMonth; i++) {
    const date = addDaysToDateString(first, i);
    const slots = computeSlots({ date, durationMinutes, hours: hours.get(dayOfWeek(date)), busy, now, settings });
    days.push({ date, available: slots.length > 0, slots: slots.length });
  }
  return days;
}

/** True when [start, start+duration] is a valid, free slot right now. */
export async function isSlotAvailable(
  start: Date,
  durationMinutes: number,
  settings: BusinessSettings,
  opts: { db?: Db; excludeAppointmentId?: string; ignoreRules?: boolean } = {},
): Promise<boolean> {
  const db = opts.db ?? prisma;
  if (opts.ignoreRules) {
    // Admin booking: only checks conflicts, not hours / notice / slot grid.
    const end = new Date(start.getTime() + durationMinutes * MIN);
    const busy = await loadBusy(db, new Date(start.getTime() - 24 * 60 * MIN), new Date(end.getTime() + 24 * 60 * MIN), settings.bufferMinutes, opts.excludeAppointmentId);
    const candidate = { start, end: new Date(end.getTime() + settings.bufferMinutes * MIN) };
    return !busy.some((b) => overlaps(candidate, b));
  }
  const date = zonedDateString(start, settings.timezone);
  const slots = await slotsForDate(date, durationMinutes, settings, opts);
  return slots.some((s) => s.getTime() === start.getTime());
}
