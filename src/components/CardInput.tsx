import { CreditCard } from 'lucide-react';
import type { CardType } from '../types';
import { formatCardNumber } from '../utils/card';
import { CardTypeBadge } from './CardTypeBadge';
import { FormField } from './FormField';

interface CardInputProps {
  value: string;
  cardType: CardType;
  error?: string;
  onChange: (value: string) => void;
  onBlur: () => void;
}

/**
 * Card-number field: digits are grouped in fours while typing and the
 * detected network is shown as a badge.
 */
export function CardInput({ value, cardType, error, onChange, onBlur }: CardInputProps) {
  return (
    <FormField
      field="cardNumber"
      label="Card number"
      value={formatCardNumber(value)}
      onChange={onChange}
      onBlur={onBlur}
      error={error}
      placeholder="4242 4242 4242 4242"
      inputMode="numeric"
      autoComplete="cc-number"
      icon={<CreditCard size={15} />}
      trailing={<CardTypeBadge type={cardType} />}
    />
  );
}
