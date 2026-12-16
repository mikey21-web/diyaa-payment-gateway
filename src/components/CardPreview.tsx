import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react';
import type { PointerEvent } from 'react';
import type { CardType, PaymentFormValues } from '../types';
import { getCardConfig, maskedCardNumber } from '../utils/card';
import { springs } from '../utils/motion';

interface CardPreviewProps {
  values: PaymentFormValues;
  cardType: CardType;
  /** Adds the live authorising sweep while a payment is in flight. */
  isProcessing?: boolean;
}

/** Maximum tilt in degrees – enough to feel physical, not enough to distort. */
const TILT = 8;

/**
 * Live, purely visual preview of the card being entered.
 * Hidden from assistive technology – the labelled inputs are the source of truth.
 *
 * The card tilts toward the pointer with a spring and carries a specular
 * glare that follows it, like a real laminated card under a light.
 */
export function CardPreview({ values, cardType, isProcessing = false }: CardPreviewProps) {
  const reduceMotion = useReducedMotion();

  const rotateXRaw = useMotionValue(0);
  const rotateYRaw = useMotionValue(0);
  const glareXRaw = useMotionValue(50);
  const glareYRaw = useMotionValue(50);

  const rotateX = useSpring(rotateXRaw, springs.gentle);
  const rotateY = useSpring(rotateYRaw, springs.gentle);
  const glareX = useSpring(glareXRaw, springs.snappy);
  const glareY = useSpring(glareYRaw, springs.snappy);

  const glare = useMotionTemplate`radial-gradient(340px circle at ${glareX}% ${glareY}%, rgb(255 255 255 / 0.55), transparent 62%)`;

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (reduceMotion) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;

    rotateYRaw.set((px - 0.5) * TILT * 2);
    rotateXRaw.set((0.5 - py) * TILT * 2);
    glareXRaw.set(px * 100);
    glareYRaw.set(py * 100);
  };

  const handlePointerLeave = () => {
    rotateYRaw.set(0);
    rotateXRaw.set(0);
    glareXRaw.set(50);
    glareYRaw.set(50);
  };

  const name = values.cardholderName.trim();

  return (
    <motion.div
      className="card-preview-frame"
      initial={{ opacity: 0, y: 18, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ ...springs.gentle, delay: 0.05 }}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <motion.div
        className="card-preview"
        data-card={cardType}
        style={{ rotateX, rotateY, transformPerspective: 1000 }}
        aria-hidden="true"
      >
        <motion.span className="card-preview__glare" style={{ background: glare }} />
        <span className="card-preview__holo" />
        {isProcessing && <span className="card-preview__scan" />}

        <div className="card-preview__top">
          <span className="card-preview__chip" />
          <svg
            className="card-preview__contactless"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          >
            <path d="M7.5 8.5a7 7 0 0 1 0 7" />
            <path d="M11 6.5a10 10 0 0 1 0 11" />
            <path d="M14.5 4.5a13 13 0 0 1 0 15" />
          </svg>

          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={cardType}
              className="card-preview__network"
              initial={{ opacity: 0, y: -5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 5 }}
              transition={{ duration: 0.16 }}
            >
              {cardType === 'unknown' ? 'Paylane' : getCardConfig(cardType).label}
            </motion.span>
          </AnimatePresence>
        </div>

        <p className="card-preview__number">{maskedCardNumber(values.cardNumber, cardType)}</p>

        <div className="card-preview__bottom">
          <div className="card-preview__item">
            <span className="card-preview__label">Card holder</span>
            <span className="card-preview__value">{name ? name.toUpperCase() : 'YOUR NAME'}</span>
          </div>
          <div className="card-preview__item card-preview__item--right">
            <span className="card-preview__label">Expires</span>
            <span className="card-preview__value">{values.expiry || 'MM/YY'}</span>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
