import type { Locale } from "./types";

export function money(cents: number, locale: Locale = "fr", currency = "cad") {
  const value = cents / 100;
  return new Intl.NumberFormat(locale === "fr" ? "fr-CA" : "en-CA", {
    style: "currency",
    currency: currency.toUpperCase(),
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function duration(minutes: number, locale: Locale = "fr") {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  if (!m) return `${h} h`;
  return locale === "fr" ? `${h} h ${String(m).padStart(2, "0")}` : `${h} h ${m} min`;
}

const TZ = "America/Toronto";
const loc = (l: Locale) => (l === "fr" ? "fr-CA" : "en-CA");

export function dateLong(iso: string | Date, locale: Locale, tz = TZ) {
  return new Intl.DateTimeFormat(loc(locale), { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: tz }).format(new Date(iso));
}
export function dateShort(iso: string | Date, locale: Locale, tz = TZ) {
  return new Intl.DateTimeFormat(loc(locale), { day: "numeric", month: "short", year: "numeric", timeZone: tz }).format(new Date(iso));
}
export function time(iso: string | Date, locale: Locale, tz = TZ) {
  return new Intl.DateTimeFormat(loc(locale), { hour: "2-digit", minute: "2-digit", hour12: locale === "en", timeZone: tz }).format(new Date(iso));
}
export function dateTime(iso: string | Date, locale: Locale, tz = TZ) {
  return `${dateLong(iso, locale, tz)} · ${time(iso, locale, tz)}`;
}
export function monthLabel(ym: string, locale: Locale) {
  const [y, m] = ym.split("-").map(Number);
  return new Intl.DateTimeFormat(loc(locale), { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 15)));
}
export function weekdayShort(dow: number, locale: Locale) {
  return new Intl.DateTimeFormat(loc(locale), { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 7 + dow)));
}
export function weekdayLong(dow: number, locale: Locale) {
  return new Intl.DateTimeFormat(loc(locale), { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 7 + dow)));
}
/** YYYY-MM-DD in the business time zone. */
export function ymd(d: Date | string, tz = TZ) {
  return new Date(d).toLocaleDateString("en-CA", { timeZone: tz });
}
export function hhmm(t: string, locale: Locale) {
  const [h, m] = t.split(":").map(Number);
  if (locale === "fr") return `${h} h ${String(m).padStart(2, "0")}`;
  const ampm = h >= 12 ? "PM" : "AM";
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${ampm}`;
}
/** Turns "2026-12-20" + "09:30" (business time) into an ISO string. */
export function zonedToIso(date: string, hm: string, tz = TZ) {
  const probe = new Date(`${date}T${hm}:00Z`);
  const local = new Date(probe.toLocaleString("en-US", { timeZone: tz }));
  return new Date(probe.getTime() + (probe.getTime() - local.getTime())).toISOString();
}
export function hmInTz(iso: string, tz = TZ) {
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: tz });
}
