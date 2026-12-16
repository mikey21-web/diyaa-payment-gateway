export interface ParsedExpiry {
  month: number;
  year: number;
}

/** Parses a complete `MM/YY` expiry, or returns null when invalid. */
export function parseExpiry(value: string): ParsedExpiry | null {
  const match = /^(\d{2})\/(\d{2})$/.exec(value.trim());
  if (!match) return null;

  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  if (month < 1 || month > 12) return null;
  return { month, year };
}

/** A card is valid through the end of its expiry month. */
export function isExpired(value: string, now: Date = new Date()): boolean {
  const parsed = parseExpiry(value);
  if (!parsed) return true;
  return new Date(parsed.year, parsed.month, 1) <= now;
}
