/**
 * Expiry date helpers. The form stores `MM/YY`; parsing and the
 * "is it in the past?" check live here so they stay testable.
 */

/** Formats free-typed digits into `MM/YY` (no trailing slash until needed). */
export function formatExpiryInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export interface ParsedExpiry {
  month: number;
  /** Full year, e.g. 2027. */
  year: number;
}

/** Parses a complete `MM/YY` string, or returns null when it is not valid. */
export function parseExpiry(value: string): ParsedExpiry | null {
  const match = /^(\d{2})\/(\d{2})$/.exec(value.trim());
  if (!match) return null;

  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  if (month < 1 || month > 12) return null;
  return { month, year };
}

/**
 * A card is valid through the end of its expiry month, so we compare
 * against the first instant of the following month.
 */
export function isExpired(value: string, now: Date = new Date()): boolean {
  const parsed = parseExpiry(value);
  if (!parsed) return true;
  const firstOfNextMonth = new Date(parsed.year, parsed.month, 1);
  return firstOfNextMonth <= now;
}

/** Returns a human-readable error, or null when the expiry is usable. */
export function validateExpiry(value: string, now: Date = new Date()): string | null {
  if (!value) return 'Expiry date is required';
  if (!/^\d{2}\/\d{2}$/.test(value)) return 'Use MM/YY format';
  if (!parseExpiry(value)) return 'Enter a valid month (01–12)';
  if (isExpired(value, now)) return 'This card has expired';
  return null;
}

/** A future MM/YY value – used by the demo "fill test card" action. */
export function expiryYearsFromNow(years = 3, now: Date = new Date()): string {
  const date = new Date(now.getFullYear() + years, now.getMonth(), 1);
  return `${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getFullYear()).slice(-2)}`;
}
