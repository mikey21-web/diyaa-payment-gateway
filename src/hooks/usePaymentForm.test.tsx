import { act, renderHook } from '@testing-library/react';
import type { FormEvent } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { usePaymentForm } from './usePaymentForm';

function setup() {
  const onSubmit = vi.fn();
  const { result } = renderHook(() => usePaymentForm({ onSubmit }));
  return { result, onSubmit };
}

function fillValidForm(form: ReturnType<typeof setup>['result']) {
  act(() => {
    form.current.setFieldValue('cardholderName', 'Ada Lovelace');
    form.current.setFieldValue('cardNumber', '4242424242424242');
    form.current.setFieldValue('expiry', '1230');
    form.current.setFieldValue('cvv', '123');
    form.current.setFieldValue('amount', '250.50');
  });
}

describe('usePaymentForm', () => {
  it('starts invalid and without visible errors', () => {
    const { result } = setup();
    expect(result.current.isValid).toBe(false);
    expect(result.current.visibleErrors).toEqual({});
  });

  it('detects the card type while typing', () => {
    const { result } = setup();
    act(() => result.current.setFieldValue('cardNumber', '4242424242424242'));
    expect(result.current.cardType).toBe('visa');
    expect(result.current.values.cardNumber).toBe('4242424242424242');
  });

  it('shows a field error only after the field is blurred', () => {
    const { result } = setup();
    act(() => result.current.setFieldValue('cardholderName', 'A'));
    expect(result.current.visibleErrors.cardholderName).toBeUndefined();

    act(() => result.current.blurField('cardholderName'));
    expect(result.current.visibleErrors.cardholderName).toBe('Enter the full name on the card');
  });

  it('rejects a past expiry date', () => {
    const { result } = setup();
    act(() => result.current.setFieldValue('expiry', '0120'));
    expect(result.current.errors.expiry).toBe('This card has expired');
  });

  it('requires a 4-digit CVV for Amex', () => {
    const { result } = setup();
    act(() => result.current.setFieldValue('cardNumber', '378282246310005'));
    act(() => result.current.setFieldValue('cvv', '123'));
    expect(result.current.errors.cvv).toBe('Amex security codes are 4 digits');

    act(() => result.current.setFieldValue('cvv', '1234'));
    expect(result.current.errors.cvv).toBeUndefined();
  });

  it('caps the CVV at 3 digits for Visa', () => {
    const { result } = setup();
    act(() => result.current.setFieldValue('cardNumber', '4242424242424242'));
    act(() => result.current.setFieldValue('cvv', '12345'));
    expect(result.current.values.cvv).toBe('123');
  });

  it('switches currency', () => {
    const { result } = setup();
    act(() => result.current.setCurrency('USD'));
    expect(result.current.values.currency).toBe('USD');
  });

  it('submits only once the whole form is valid', () => {
    const { result, onSubmit } = setup();
    fillValidForm(result);

    expect(result.current.isValid).toBe(true);
    act(() =>
      result.current.handleSubmit({
        preventDefault: () => {},
      } as FormEvent<HTMLFormElement>),
    );
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('does not submit an invalid form', () => {
    const { result, onSubmit } = setup();
    act(() =>
      result.current.handleSubmit({
        preventDefault: () => {},
      } as FormEvent<HTMLFormElement>),
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
