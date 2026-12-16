export type CardType = 'visa' | 'mastercard' | 'amex' | 'unknown';

export interface CardConfig {
  label: string;
  maxDigits: number;
  cvvLength: number;
}

const CARD_CONFIG: Record<CardType, CardConfig> = {
  visa: { label: 'Visa', maxDigits: 16, cvvLength: 3 },
  mastercard: { label: 'Mastercard', maxDigits: 16, cvvLength: 3 },
  amex: { label: 'Amex', maxDigits: 15, cvvLength: 4 },
  unknown: { label: 'Card', maxDigits: 16, cvvLength: 3 },
};

export function getCardConfig(type: CardType): CardConfig {
  return CARD_CONFIG[type];
}

export function toDigits(value: string): string {
  return value.replace(/\D/g, '');
}

/** Visa 4 · Mastercard 5x / 2221–2720 · Amex 34/37. */
export function detectCardType(value: string): CardType {
  const digits = toDigits(value);
  if (digits.startsWith('4')) return 'visa';
  if (digits.startsWith('5') || /^2[2-7]/.test(digits)) return 'mastercard';
  if (/^3[47]/.test(digits)) return 'amex';
  return 'unknown';
}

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

export function lastFour(value: string): string {
  return toDigits(value).slice(-4);
}

/** `4242424242424242` → `•••• 4242` – safe for logs. */
export function maskCardNumber(value: string): string {
  const last4 = lastFour(value);
  return last4 ? `•••• ${last4}` : '••••';
}
