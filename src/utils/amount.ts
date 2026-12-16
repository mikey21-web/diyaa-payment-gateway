import type { Currency } from '../types';

/** Currency metadata used by the selector, the amount field and history. */
export const CURRENCIES: Record<Currency, { label: string; symbol: string; locale: string }> = {
  INR: { label: 'INR – Indian Rupee', symbol: '₹', locale: 'en-IN' },
  USD: { label: 'USD – US Dollar', symbol: '$', locale: 'en-US' },
};

/** Upper bound that keeps the demo amounts realistic. */
export const MAX_AMOUNT = 1_000_000;

/** Keeps only digits and a single dot, with at most two decimals. */
export function sanitizeAmountInput(value: string): string {
  const cleaned = value.replace(/[^\d.]/g, '');
  const [integerPart, ...rest] = cleaned.split('.');
  if (rest.length === 0) return integerPart;
  return `${integerPart}.${rest.join('').slice(0, 2)}`;
}

export function parseAmount(value: string): number {
  return Number(value.replace(/,/g, ''));
}

/** Returns a human-readable error, or null when the amount is payable. */
export function validateAmount(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return 'Amount is required';
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return 'Enter a valid amount (up to 2 decimals)';

  const amount = parseAmount(trimmed);
  if (!Number.isFinite(amount) || amount <= 0) return 'Amount must be greater than 0';
  if (amount > MAX_AMOUNT) return `Amount must be ${MAX_AMOUNT.toLocaleString('en-US')} or less`;
  return null;
}

/** `1250.5` + INR → `₹1,250.50`; + USD → `$1,250.50`. */
export function formatMoney(amount: number, currency: Currency): string {
  const { locale } = CURRENCIES[currency];
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}
