import { z } from 'zod';
import { detectCardType, getCardConfig, luhnCheck } from './card.js';
import { isExpired, parseExpiry } from './expiry.js';

export const MAX_AMOUNT = 1_000_000;

/**
 * Payment request schema. Mirrors the frontend validators, because the
 * client can never be trusted: card numbers are Luhn-checked, expiry must
 * be in the future and CVV length must match the detected network.
 */
export function createPaymentSchema(maxAttempts: number) {
  return z
    .object({
      transactionId: z
        .string()
        .trim()
        .regex(
          /^[A-Za-z0-9_-]{8,64}$/,
          'Transaction ID must be 8–64 characters using letters, numbers, - or _',
        ),
      attempt: z.coerce.number().int().min(1).max(maxAttempts).default(1),
      amount: z.coerce
        .number()
        .finite()
        .positive('Amount must be greater than 0')
        .max(MAX_AMOUNT, `Amount must be ${MAX_AMOUNT.toLocaleString('en-US')} or less`)
        .refine(
          (value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6,
          'Amount can have at most 2 decimals',
        ),
      currency: z.enum(['INR', 'USD']),
      cardholderName: z
        .string()
        .trim()
        .min(2, 'Cardholder name is too short')
        .max(60, 'Cardholder name is too long')
        .regex(
          /^[\p{L}][\p{L}\s.'-]*$/u,
          'Cardholder name contains unsupported characters',
        ),
      cardNumber: z
        .string()
        .trim()
        .transform((value) => value.replace(/[\s-]/g, ''))
        .refine((value) => /^\d{12,19}$/.test(value), 'Card number must be 12–19 digits'),
      expiry: z
        .string()
        .trim()
        .regex(/^\d{2}\/\d{2}$/, 'Expiry date must use MM/YY format'),
      cvv: z
        .string()
        .trim()
        .regex(/^\d{3,4}$/, 'CVV must be 3 or 4 digits'),
    })
    .superRefine((payment, ctx) => {
      const type = detectCardType(payment.cardNumber);

      if (type === 'unknown') {
        ctx.addIssue({
          code: 'custom',
          path: ['cardNumber'],
          message: 'Only Visa, Mastercard and Amex are supported',
        });
      } else {
        const config = getCardConfig(type);
        if (payment.cardNumber.length !== config.maxDigits) {
          ctx.addIssue({
            code: 'custom',
            path: ['cardNumber'],
            message: `Card number must be ${config.maxDigits} digits for ${config.label}`,
          });
        }
        if (!luhnCheck(payment.cardNumber)) {
          ctx.addIssue({
            code: 'custom',
            path: ['cardNumber'],
            message: 'Card number is invalid',
          });
        }
        if (payment.cvv.length !== config.cvvLength) {
          ctx.addIssue({
            code: 'custom',
            path: ['cvv'],
            message:
              type === 'amex'
                ? 'Amex security codes are 4 digits'
                : `CVV must be ${config.cvvLength} digits`,
          });
        }
      }

      if (!parseExpiry(payment.expiry)) {
        ctx.addIssue({
          code: 'custom',
          path: ['expiry'],
          message: 'Expiry date must be a valid month (01–12)',
        });
      } else if (isExpired(payment.expiry)) {
        ctx.addIssue({
          code: 'custom',
          path: ['expiry'],
          message: 'Card has expired',
        });
      }
    });
}

export type PaymentInput = z.infer<ReturnType<typeof createPaymentSchema>>;

interface IssueLike {
  path: readonly PropertyKey[];
  message: string;
}

/** Groups zod issues into `{ field: [messages] }` for the API response. */
export function fieldErrors(issues: readonly IssueLike[]): Record<string, string[]> {
  const grouped: Record<string, string[]> = {};
  for (const issue of issues) {
    const key = issue.path.length > 0 ? issue.path.map(String).join('.') : '_';
    (grouped[key] ??= []).push(issue.message);
  }
  return grouped;
}
