/** Keep only digits for stored price values. */
export function vndDigitsOnly(raw: string): string {
  return raw.replace(/\D/g, "");
}

/** Vietnamese-style grouping with dots (e.g. 1.500.000). */
export function formatVndDots(digits: string): string {
  const d = vndDigitsOnly(digits);
  if (!d) return "";
  return d.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** If `raw` is digits-only (VND amount stored compact), format with dots + ₫; else return trimmed text. */
export function formatPriceCell(raw: string): string {
  const t = raw.trim();
  if (!t) return "";
  if (/^\d+$/.test(t)) return `${formatVndDots(t)} ₫`;
  return t;
}

/** Format a numeric VND amount (e.g. from `artist_services.price_min`). */
export function formatVndAmount(amount: number | null | undefined): string {
  if (amount == null || !Number.isFinite(amount) || amount <= 0) return "";
  return formatPriceCell(String(Math.round(amount)));
}

/** Single price or min–max range for catalog display. */
export function formatServicePriceRange(
  priceMin: number | null | undefined,
  priceMax: number | null | undefined,
): string {
  const min = formatVndAmount(priceMin);
  const max = formatVndAmount(priceMax);
  if (min && max && priceMin != null && priceMax != null && priceMin !== priceMax) {
    return `${min} – ${max}`;
  }
  return min || max || "";
}
