import { describe, expect, it } from 'vitest';
import { createPaymentSchema } from '../src/utils/validation.js';
import { basePayment } from './helpers.js';

const schema = createPaymentSchema(3);

/** Messages attached to one field (or every message when omitted). */
function issuesFor(payment: unknown, field?: string): string[] {
  const result = schema.safeParse(payment);
  if (result.success) return [];
  return result.error.issues
    .filter((issue) => !field || issue.path.join('.') === field)
    .map((issue) => issue.message);
}

describe('payment schema', () => {
  it('accepts a well-formed payment', () => {
    expect(schema.safeParse(basePayment()).success).toBe(true);
  });

  it('defaults the attempt to 1', () => {
    const { attempt: _attempt, ...rest } = basePayment();
    const result = schema.safeParse(rest);
    expect(result.success && result.data.attempt).toBe(1);
  });

  it('rejects attempts above the configured cap', () => {
    expect(issuesFor(basePayment({ attempt: 4 }), 'attempt').length).toBeGreaterThan(0);
  });

  it('rejects expired cards', () => {
    expect(issuesFor(basePayment({ expiry: '01/20' }), 'expiry')).toContain('Card has expired');
  });

  it('rejects impossible months', () => {
    expect(issuesFor(basePayment({ expiry: '13/30' }), 'expiry')).toContain(
      'Expiry date must be a valid month (01–12)',
    );
  });

  it('requires a 4-digit CVV for Amex', () => {
    const amex = { cardNumber: '378282246310005' };
    expect(issuesFor(basePayment({ ...amex, cvv: '123' }), 'cvv')).toContain(
      'Amex security codes are 4 digits',
    );
    expect(schema.safeParse(basePayment({ ...amex, cvv: '1234' })).success).toBe(true);
  });

  it('rejects a bad Luhn checksum', () => {
    expect(issuesFor(basePayment({ cardNumber: '4242424242424241' }), 'cardNumber')).toContain(
      'Card number is invalid',
    );
  });

  it('rejects unsupported networks', () => {
    expect(issuesFor(basePayment({ cardNumber: '6011111111111117' }), 'cardNumber')).toContain(
      'Only Visa, Mastercard and Amex are supported',
    );
  });

  it('normalises spaced card numbers', () => {
    const result = schema.safeParse(basePayment({ cardNumber: '4242 4242 4242 4242' }));
    expect(result.success && result.data.cardNumber).toBe('4242424242424242');
  });

  it('rejects non-positive and overly precise amounts', () => {
    expect(issuesFor(basePayment({ amount: 0 }), 'amount')).toContain(
      'Amount must be greater than 0',
    );
    expect(issuesFor(basePayment({ amount: -10 }), 'amount').length).toBeGreaterThan(0);
    expect(issuesFor(basePayment({ amount: 10.999 }), 'amount')).toContain(
      'Amount can have at most 2 decimals',
    );
    expect(issuesFor(basePayment({ amount: 1_000_001 }), 'amount').length).toBeGreaterThan(0);
  });

  it('rejects unsupported currencies', () => {
    expect(issuesFor(basePayment({ currency: 'EUR' }), 'currency').length).toBeGreaterThan(0);
  });

  it('rejects missing or malformed transaction ids', () => {
    expect(issuesFor(basePayment({ transactionId: 'short' }), 'transactionId').length).toBeGreaterThan(0);
    expect(issuesFor(basePayment({ transactionId: 'not a valid id!' }), 'transactionId').length).toBeGreaterThan(0);
  });

  it('accepts UUID-style transaction ids', () => {
    expect(
      schema.safeParse(basePayment({ transactionId: '4f146858-1c9e-4f7e-8f8e-1d2a3b4c5d6e' }))
        .success,
    ).toBe(true);
  });
});
