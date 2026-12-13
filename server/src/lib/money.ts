/** All amounts are integer cents. */
export function percentOf(cents: number, percent: number): number {
  return Math.round((cents * percent) / 100);
}

/** Percentage rate that may be fractional, e.g. 9.975 for QST. */
export function rateOf(cents: number, ratePercent: number): number {
  return Math.round((cents * ratePercent) / 100);
}

export function formatMoney(cents: number, currency = "cad", locale: "fr" | "en" = "fr"): string {
  return new Intl.NumberFormat(locale === "fr" ? "fr-CA" : "en-CA", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(cents / 100);
}
