import { fromZonedTime, formatInTimeZone, toZonedTime } from "date-fns-tz";
import { addDays } from "date-fns";

/** "2026-12-20" + "09:30" in the business time zone → UTC Date. */
export function zonedDateTime(date: string, time: string, tz: string): Date {
  return fromZonedTime(`${date}T${time}:00`, tz);
}

/** Calendar date (YYYY-MM-DD) of an instant, in the business time zone. */
export function zonedDateString(at: Date, tz: string): string {
  return formatInTimeZone(at, tz, "yyyy-MM-dd");
}

/** Day of week (0 = Sunday) of a YYYY-MM-DD date. */
export function dayOfWeek(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function addDaysToDateString(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const next = addDays(new Date(Date.UTC(y, m - 1, d)), days);
  return next.toISOString().slice(0, 10);
}

export function formatAppointment(at: Date, tz: string, locale: "fr" | "en"): string {
  const z = toZonedTime(at, tz);
  return new Intl.DateTimeFormat(locale === "fr" ? "fr-CA" : "en-CA", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: locale === "en",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(z.getFullYear(), z.getMonth(), z.getDate(), z.getHours(), z.getMinutes())));
}

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
