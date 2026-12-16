import type { CardType } from '../types';
import { getCardConfig } from '../utils/card';

interface CardTypeBadgeProps {
  type: CardType;
}

/** Small network badge shown inside the card-number field. */
export function CardTypeBadge({ type }: CardTypeBadgeProps) {
  if (type === 'unknown') return null;

  return (
    <span className="card-badge" data-card={type}>
      {getCardConfig(type).label}
    </span>
  );
}
