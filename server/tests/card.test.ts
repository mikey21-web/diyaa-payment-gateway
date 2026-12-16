import { describe, expect, it } from 'vitest';
import { detectCardType, getCardConfig, lastFour, luhnCheck, maskCardNumber } from '../src/utils/card.js';

describe('card utilities', () => {
  it('detects supported networks from their prefixes', () => {
    expect(detectCardType('4242')).toBe('visa');
    expect(detectCardType('5555')).toBe('mastercard');
    expect(detectCardType('2221')).toBe('mastercard');
    expect(detectCardType('3782')).toBe('amex');
    expect(detectCardType('3714')).toBe('amex');
    expect(detectCardType('6011')).toBe('unknown');
    expect(detectCardType('')).toBe('unknown');
  });

  it('validates checksums with Luhn', () => {
    expect(luhnCheck('4242424242424242')).toBe(true);
    expect(luhnCheck('5555555555554444')).toBe(true);
    expect(luhnCheck('378282246310005')).toBe(true);
    expect(luhnCheck('4242424242424241')).toBe(false);
    expect(luhnCheck('')).toBe(false);
  });

  it('knows per-network lengths', () => {
    expect(getCardConfig('amex')).toMatchObject({ maxDigits: 15, cvvLength: 4 });
    expect(getCardConfig('visa')).toMatchObject({ maxDigits: 16, cvvLength: 3 });
  });

  it('extracts and masks the last four digits', () => {
    expect(lastFour('4242 4242 4242 4242')).toBe('4242');
    expect(maskCardNumber('4242424242424242')).toBe('•••• 4242');
    expect(maskCardNumber('')).toBe('••••');
  });
});
