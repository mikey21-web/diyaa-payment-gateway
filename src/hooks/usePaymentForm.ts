import { useCallback, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import type {
  CardConfig,
  CardType,
  Currency,
  FormErrors,
  FormTouched,
  PaymentFormValues,
  ValidatedField,
} from '../types';
import { sanitizeAmountInput } from '../utils/amount';
import { detectCardType, getCardConfig, toDigits } from '../utils/card';
import { formatExpiryInput } from '../utils/expiry';
import { FIELD_ORDER, fieldInputId } from '../utils/ids';
import { validateForm } from '../utils/validation';

export const initialFormValues: PaymentFormValues = {
  cardholderName: '',
  cardNumber: '',
  expiry: '',
  cvv: '',
  amount: '',
  currency: 'INR',
};

/** Everything a form field needs, returned by the hook. */
export interface PaymentFormApi {
  values: PaymentFormValues;
  errors: FormErrors;
  /** Errors filtered down to touched (or submitted) fields. */
  visibleErrors: FormErrors;
  touched: FormTouched;
  isValid: boolean;
  cardType: CardType;
  cardConfig: CardConfig;
  setFieldValue: (field: keyof PaymentFormValues, value: string) => void;
  setCurrency: (currency: Currency) => void;
  blurField: (field: ValidatedField) => void;
  handleSubmit: (event: FormEvent<HTMLFormElement>) => void;
  reset: () => void;
}

interface UsePaymentFormOptions {
  onSubmit: (values: PaymentFormValues) => void;
}

/**
 * Owns the form values and turns raw keystrokes into well-formed values
 * (digits-only card number, MM/YY expiry, capped CVV, ...).
 *
 * Validation is derived – never stored – so it is always in sync with the
 * current values. Errors are surfaced per field once that field has been
 * blurred, and then update live while the user types.
 */
export function usePaymentForm({ onSubmit }: UsePaymentFormOptions): PaymentFormApi {
  const [values, setValues] = useState<PaymentFormValues>(initialFormValues);
  const [touched, setTouched] = useState<FormTouched>({});
  const [submitted, setSubmitted] = useState(false);

  const cardType = useMemo(() => detectCardType(values.cardNumber), [values.cardNumber]);
  const cardConfig = useMemo(() => getCardConfig(cardType), [cardType]);
  const errors = useMemo(() => validateForm(values), [values]);
  const isValid = Object.keys(errors).length === 0;

  const visibleErrors = useMemo(() => {
    const visible: FormErrors = {};
    for (const field of FIELD_ORDER) {
      if ((touched[field] || submitted) && errors[field]) visible[field] = errors[field];
    }
    return visible;
  }, [errors, touched, submitted]);

  const setFieldValue = useCallback((field: keyof PaymentFormValues, rawValue: string) => {
    setValues((previous) => {
      const previousType = detectCardType(previous.cardNumber);
      const next = { ...previous };

      switch (field) {
        case 'cardNumber': {
          const digits = toDigits(rawValue);
          const nextType = detectCardType(digits);
          next.cardNumber = digits.slice(0, getCardConfig(nextType).maxDigits);
          // CVV rules follow the card type (Amex: 4 digits).
          if (nextType !== previousType) {
            next.cvv = next.cvv.slice(0, getCardConfig(nextType).cvvLength);
          }
          break;
        }
        case 'expiry':
          next.expiry = formatExpiryInput(rawValue);
          break;
        case 'cvv':
          next.cvv = toDigits(rawValue).slice(0, getCardConfig(previousType).cvvLength);
          break;
        case 'amount':
          next.amount = sanitizeAmountInput(rawValue);
          break;
        case 'cardholderName':
          next.cardholderName = rawValue.slice(0, 60);
          break;
        case 'currency':
          next.currency = rawValue as Currency;
          break;
      }

      return next;
    });
  }, []);

  const setCurrency = useCallback((currency: Currency) => {
    setValues((previous) => ({ ...previous, currency }));
  }, []);

  const blurField = useCallback((field: ValidatedField) => {
    setTouched((previous) => (previous[field] ? previous : { ...previous, [field]: true }));
  }, []);

  const handleSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setSubmitted(true);

      if (!isValid) {
        // Never leave keyboard users stranded – focus the first bad field.
        const firstInvalid = FIELD_ORDER.find((field) => errors[field]);
        if (firstInvalid) document.getElementById(fieldInputId(firstInvalid))?.focus();
        return;
      }

      onSubmit(values);
    },
    [errors, isValid, onSubmit, values],
  );

  const reset = useCallback(() => {
    setValues(initialFormValues);
    setTouched({});
    setSubmitted(false);
  }, []);

  return {
    values,
    errors,
    visibleErrors,
    touched,
    isValid,
    cardType,
    cardConfig,
    setFieldValue,
    setCurrency,
    blurField,
    handleSubmit,
    reset,
  };
}
