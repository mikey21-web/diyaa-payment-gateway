import type { CardType, FormErrors, PaymentFormValues } from '../types';
import { validateAmount } from './amount';
import { detectCardType, getCardConfig, luhnCheck } from './card';
import { validateExpiry } from './expiry';

/**
 * Field-level validators. Each returns a friendly message or null.
 * They are pure so the form can re-run them on every keystroke.
 */

export function validateCardholderName(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return 'Cardholder name is required';
  if (trimmed.length < 2) return 'Enter the full name on the card';
  if (trimmed.length > 60) return 'Name is too long (60 characters max)';
  if (!/^[\p{L}][\p{L}\s.'-]*$/u.test(trimmed)) {
    return 'Use letters, spaces, apostrophes, hyphens or periods only';
  }
  return null;
}

export function validateCardNumber(digits: string, type: CardType): string | null {
  if (!digits) return 'Card number is required';
  if (type === 'unknown') return 'Only Visa, Mastercard and Amex are supported';

  const { maxDigits } = getCardConfig(type);
  if (digits.length < maxDigits) return `Card number must be ${maxDigits} digits`;
  if (digits.length > maxDigits) return `Card number must be at most ${maxDigits} digits`;
  if (!luhnCheck(digits)) return 'Check the card number and try again';
  return null;
}

export function validateCvv(value: string, type: CardType): string | null {
  if (!value) return 'CVV is required';
  if (!/^\d+$/.test(value)) return 'CVV must contain digits only';

  const { cvvLength } = getCardConfig(type);
  if (value.length !== cvvLength) {
    return type === 'amex'
      ? 'Amex security codes are 4 digits'
      : `CVV must be ${cvvLength} digits`;
  }
  return null;
}

/** Runs every validator and returns only fields that have errors. */
export function validateForm(values: PaymentFormValues): FormErrors {
  const errors: FormErrors = {};

  const nameError = validateCardholderName(values.cardholderName);
  if (nameError) errors.cardholderName = nameError;

  // Card type is inferred here as well so validateForm can run standalone.
  const type = detectCardType(values.cardNumber);
  const numberError = validateCardNumber(values.cardNumber, type);
  if (numberError) errors.cardNumber = numberError;

  const expiryError = validateExpiry(values.expiry);
  if (expiryError) errors.expiry = expiryError;

  const cvvError = validateCvv(values.cvv, type);
  if (cvvError) errors.cvv = cvvError;

  const amountError = validateAmount(values.amount);
  if (amountError) errors.amount = amountError;

  return errors;
}
