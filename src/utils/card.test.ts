import { describe, expect, it } from 'vitest';
import {
  detectCardType,
  formatCardNumber,
  getCardConfig,
  luhnCheck,
  maskedCardNumber,
} from './card';

describe('detectCardType', () => {
  it('detects Visa from a leading 4', () => {
    expect(detectCardType('4242')).toBe('visa');
  });

  it('detects Mastercard from 5x', () => {
    expect(detectCardType('5555')).toBe('mastercard');
  });

  it('detects Mastercard from the 2221–2720 range', () => {
    expect(detectCardType('2221')).toBe('mastercard');
    expect(detectCardType('2720')).toBe('mastercard');
  });

  it('detects Amex from 34 and 37', () => {
    expect(detectCardType('3782')).toBe('amex');
    expect(detectCardType('3714')).toBe('amex');
  });

  it('returns unknown for unsupported prefixes', () => {
    expect(detectCardType('6011')).toBe('unknown');
    expect(detectCardType('')).toBe('unknown');
  });
});

describe('formatCardNumber', () => {
  it('groups complete numbers in fours', () => {
    expect(formatCardNumber('4242424242424242')).toBe('4242 4242 4242 4242');
  });

  it('groups partial input while typing', () => {
    expect(formatCardNumber('424242')).toBe('4242 42');
    expect(formatCardNumber('4242')).toBe('4242');
  });

  it('ignores non-digits', () => {
    expect(formatCardNumber('4242-4242')).toBe('4242 4242');
  });
});

describe('luhnCheck', () => {
  it('accepts the standard test numbers', () => {
    for (const number of ['4242424242424242', '5555555555554444', '378282246310005']) {
      expect(luhnCheck(number)).toBe(true);
    }
  });

  it('rejects an invalid checksum', () => {
    expect(luhnCheck('4242424242424241')).toBe(false);
  });

  it('rejects empty input', () => {
    expect(luhnCheck('')).toBe(false);
  });
});

describe('card configuration', () => {
  it('uses 15 digits and a 4-digit CVV for Amex', () => {
    expect(getCardConfig('amex').maxDigits).toBe(15);
    expect(getCardConfig('amex').cvvLength).toBe(4);
  });

  it('uses 16 digits and a 3-digit CVV for Visa', () => {
    expect(getCardConfig('visa').maxDigits).toBe(16);
    expect(getCardConfig('visa').cvvLength).toBe(3);
  });
});

describe('maskedCardNumber', () => {
  it('pads missing digits with bullets', () => {
    expect(maskedCardNumber('4242', 'visa')).toBe('4242 •••• •••• ••••');
  });

  it('respects the Amex length', () => {
    expect(maskedCardNumber('3782', 'amex')).toBe('3782 •••• •••• •••');
  });
});
