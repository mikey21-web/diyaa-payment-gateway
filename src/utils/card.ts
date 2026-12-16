import type { CardConfig, CardType } from '../types';

/**
 * Card-network knowledge: detection, formatting, Luhn checksum and the
 * per-network limits (number length, CVV length).
 *
 * Everything here is pure so it can be unit tested without a DOM.
 */

const CARD_CONFIG: Record<CardType, CardConfig> = {
  visa: { label: 'Visa', maxDigits: 16, cvvLength: 3 },
  mastercard: { label: 'Mastercard', maxDigits: 16, cvvLength: 3 },
  amex: { label: 'Amex', maxDigits: 15, cvvLength: 4 },
  unknown: { label: 'Card', maxDigits: 16, cvvLength: 3 },
};

export function getCardConfig(type: CardType): CardConfig {
  return CARD_CONFIG[type];
}

/** Strips everything that is not a digit. */
export function toDigits(value: string): string {
  return value.replace(/\D/g, '');
}

/**
 * Detects the network from the leading digits.
 * Visa: 4 · Mastercard: 5x or 2221–2720 · Amex: 34/37.
 */
export function detectCardType(value: string): CardType {
  const digits = toDigits(value);
  if (digits.startsWith('4')) return 'visa';
  if (digits.startsWith('5') || /^2[2-7]/.test(digits)) return 'mastercard';
  if (/^3[47]/.test(digits)) return 'amex';
  return 'unknown';
}

/** Clamps the digit count to what the detected network supports. */
export function clampCardDigits(digits: string, type: CardType): string {
  return digits.slice(0, getCardConfig(type).maxDigits);
}

/** Groups any string in blocks of four: `424242` → `4242 42`. */
export function groupInFours(value: string): string {
  return value.match(/.{1,4}/g)?.join(' ') ?? '';
}

/** Groups digits in blocks of four: `4242424242424242` → `4242 4242 4242 4242`. */
export function formatCardNumber(value: string): string {
  return groupInFours(toDigits(value));
}

/**
 * Renders the number for the card preview: typed digits first, remaining
 * positions as bullets, grouped like the input.
 */
export function maskedCardNumber(value: string, type: CardType): string {
  const digits = clampCardDigits(toDigits(value), type);
  const padded = digits.padEnd(getCardConfig(type).maxDigits, '•');
  return groupInFours(padded);
}

/** Luhn (mod 10) checksum – the standard sanity check every issuer uses. */
export function luhnCheck(value: string): boolean {
  const digits = toDigits(value);
  if (digits.length === 0) return false;

  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

/** Last four digits, for the history (never store the full PAN). */
export function lastFour(value: string): string {
  return toDigits(value).slice(-4);
}
