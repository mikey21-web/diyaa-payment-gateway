import type { ValidatedField } from '../types';

/** Order used when focusing the first invalid field after submit. */
export const FIELD_ORDER: ValidatedField[] = [
  'cardholderName',
  'cardNumber',
  'expiry',
  'cvv',
  'amount',
];

export const fieldInputId = (field: ValidatedField): string => `field-${field}`;
export const fieldErrorId = (field: ValidatedField): string => `field-${field}-error`;
export const fieldHintId = (field: ValidatedField): string => `field-${field}-hint`;
