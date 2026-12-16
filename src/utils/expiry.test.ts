import { describe, expect, it } from 'vitest';
import { formatExpiryInput, isExpired, parseExpiry, validateExpiry } from './expiry';

/** June 2026, used as "now" so the tests never depend on the real date. */
const NOW = new Date(2026, 5, 15);

describe('formatExpiryInput', () => {
  it('keeps one or two digits as typed', () => {
    expect(formatExpiryInput('1')).toBe('1');
    expect(formatExpiryInput('12')).toBe('12');
  });

  it('inserts a slash once the month is complete', () => {
    expect(formatExpiryInput('123')).toBe('12/3');
  });

  it('caps the year at two digits', () => {
    expect(formatExpiryInput('12265')).toBe('12/26');
  });

  it('strips non-digit characters', () => {
    expect(formatExpiryInput('12/26')).toBe('12/26');
    expect(formatExpiryInput('ab12cd26')).toBe('12/26');
  });
});

describe('parseExpiry', () => {
  it('parses a complete value', () => {
    expect(parseExpiry('12/27')).toEqual({ month: 12, year: 2027 });
  });

  it('rejects an impossible month', () => {
    expect(parseExpiry('13/27')).toBeNull();
    expect(parseExpiry('00/27')).toBeNull();
  });

  it('rejects incomplete values', () => {
    expect(parseExpiry('12/7')).toBeNull();
    expect(parseExpiry('')).toBeNull();
  });
});

describe('isExpired', () => {
  it('keeps the current month valid', () => {
    expect(isExpired('06/26', NOW)).toBe(false);
  });

  it('expires the card after the end of its month', () => {
    expect(isExpired('05/26', NOW)).toBe(true);
    expect(isExpired('12/25', NOW)).toBe(true);
  });

  it('accepts future dates', () => {
    expect(isExpired('01/27', NOW)).toBe(false);
  });
});

describe('validateExpiry', () => {
  it('reports required and format errors', () => {
    expect(validateExpiry('', NOW)).toBe('Expiry date is required');
    expect(validateExpiry('1/26', NOW)).toBe('Use MM/YY format');
  });

  it('reports an invalid month', () => {
    expect(validateExpiry('13/26', NOW)).toBe('Enter a valid month (01–12)');
  });

  it('reports a past date', () => {
    expect(validateExpiry('05/26', NOW)).toBe('This card has expired');
  });

  it('accepts the current month', () => {
    expect(validateExpiry('06/26', NOW)).toBeNull();
  });
});
