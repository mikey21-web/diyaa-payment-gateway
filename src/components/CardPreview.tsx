import { RotateCw, ShieldCheck, Wifi, Zap } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { CardType, PaymentFormValues } from '../types';
import { getCardConfig, maskedCardNumber } from '../utils/card';
import { springs } from '../utils/motion';

/**
 * Chamfered card geometry from the provided glass checkout design,
 * normalised to a bounding-box clip path so it scales with the card.
 */
const CARD_FRONT_CLIP =
  'M 0.1 0 L 0.9444 0 A 0.0556 0.0909 0 0 1 1 0.0909 L 1 0.8364 Q 1 0.85 0.9942 0.8595 L 0.9142 0.9905 Q 0.9083 1 0.9 1 L 0.0556 1 A 0.0556 0.0909 0 0 1 0 0.9091 L 0 0.1636 Q 0 0.15 0.0058 0.1405 L 0.0858 0.0095 Q 0.0917 0 0.1 0 Z';

const CARD_BACK_CLIP =
  'M 0.0556 0 L 0.9 0 Q 0.9083 0 0.9142 0.0095 L 0.9942 0.1405 Q 1 0.15 1 0.1636 L 1 0.9091 A 0.0556 0.0909 0 0 1 0.9444 1 L 0.1 1 Q 0.0917 1 0.0858 0.9905 L 0.0058 0.8595 Q 0 0.85 0 0.8364 L 0 0.0909 A 0.0556 0.0909 0 0 1 0.0556 0 Z';

const CARD_FRONT_BORDER =
  'M 36 0 L 340 0 A 20 20 0 0 1 360 20 L 360 184 Q 360 187 357.9 189.1 L 329.1 217.9 Q 327 220 324 220 L 20 220 A 20 20 0 0 1 0 200 L 0 36 Q 0 33 2.1 30.9 L 30.9 2.1 Q 33 0 36 0 Z';

const CARD_BACK_BORDER =
  'M 20 0 L 324 0 Q 327 0 329.1 2.1 L 357.9 30.9 Q 360 33 360 36 L 360 200 A 20 20 0 0 1 340 220 L 36 220 Q 33 220 30.9 217.9 L 2.1 189.1 Q 0 187 0 184 L 0 20 A 20 20 0 0 1 20 0 Z';

interface CardPreviewProps {
  values: PaymentFormValues;
  cardType: CardType;
  isProcessing?: boolean;
  flipped: boolean;
  onFlip: () => void;
}

/**
 * Live 3D card preview: flips to the CVV side while the CVV field is
 * focused (or via the flip button) and mirrors number / holder / expiry.
 * Purely visual – hidden from assistive technology.
 */
export function CardPreview({
  values,
  cardType,
  isProcessing = false,
  flipped,
  onFlip,
}: CardPreviewProps) {
  const name = values.cardholderName.trim();
  const network = cardType === 'unknown' ? 'DIYAA' : getCardConfig(cardType).label.toUpperCase();

  return (
    <div className="card-preview-frame">
      <svg width="0" height="0" className="card-defs" aria-hidden="true">
        <defs>
          <clipPath id="cc-front-clip" clipPathUnits="objectBoundingBox">
            <path d={CARD_FRONT_CLIP} />
          </clipPath>
          <clipPath id="cc-back-clip" clipPathUnits="objectBoundingBox">
            <path d={CARD_BACK_CLIP} />
          </clipPath>
          <linearGradient id="cc-border-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.8" />
            <stop offset="15%" stopColor="#f3d790" stopOpacity="0.6" />
            <stop offset="42%" stopColor="#ffffff" stopOpacity="0.3" />
            <stop offset="70%" stopColor="#e5b850" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.55" />
          </linearGradient>
        </defs>
      </svg>

      <div className="card-stack">
        <span className="card-stack__layer card-stack__layer--far" aria-hidden="true" />
        <span className="card-stack__layer card-stack__layer--near" aria-hidden="true" />

        <div className="card-scene" aria-hidden="true">
          <motion.div
            className="card-3d"
            data-flipped={flipped}
            data-processing={isProcessing || undefined}
            animate={{ rotateY: flipped ? 180 : 0 }}
            transition={springs.gentle}
          >
            {/* Front */}
            <div className="card-face card-face--front">
              <div className="card-face__bg" />
              <div className="card-face__texture" />
              <div className="card-face__holo" />
              {isProcessing && <span className="card-face__scan" />}
              <svg
                className="card-face__border"
                viewBox="0 0 360 220"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  d={CARD_FRONT_BORDER}
                  fill="none"
                  stroke="url(#cc-border-gradient)"
                  strokeWidth="1.5"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>

              <div className="card-face__content">
                <div className="card-face__top">
                  <span className="card-emv-chip">
                    <span className="card-emv-chip__line" />
                  </span>
                  <Wifi size={19} className="card-nfc" />
                  <span className="card-platinum">Platinum</span>
                </div>

                <p className="card-number">{maskedCardNumber(values.cardNumber, cardType)}</p>

                <div className="card-face__bottom">
                  <div className="card-meta">
                    <span className="card-meta__label">Cardholder name</span>
                    <span className="card-meta__value">
                      {name ? name.toUpperCase() : 'YOUR NAME'}
                    </span>
                  </div>
                  <div className="card-meta">
                    <span className="card-meta__label">Expires</span>
                    <span className="card-meta__value card-meta__value--mono">
                      {values.expiry || 'MM/YY'}
                    </span>
                  </div>
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                      key={cardType}
                      className="card-network"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      transition={{ duration: 0.16 }}
                    >
                      {network}
                    </motion.span>
                  </AnimatePresence>
                </div>
              </div>
            </div>

            {/* Back */}
            <div className="card-face card-face--back">
              <div className="card-face__bg" />
              <div className="card-face__texture" />
              <div className="card-face__holo" />
              <svg
                className="card-face__border"
                viewBox="0 0 360 220"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  d={CARD_BACK_BORDER}
                  fill="none"
                  stroke="url(#cc-border-gradient)"
                  strokeWidth="1.5"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>

              <div className="card-face__content card-face__content--back">
                <div className="card-back__stripe" />
                <div className="card-back__row">
                  <span className="card-back__hint">
                    Authorised signature – not valid unless signed
                  </span>
                  <span className="card-back__cvv">{values.cvv || '•••'}</span>
                </div>
                <p className="card-back__note">
                  Simulated card · no real account is linked. Card details are never stored.
                </p>
                <span className="card-back__brand">diyaa</span>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      <button type="button" className="flip-btn" onClick={onFlip} aria-pressed={flipped}>
        <RotateCw size={12} />
        <span>{flipped ? 'Show front' : 'Flip to CVV'}</span>
      </button>

      <div className="trust-badges">
        <span className="trust-badge">
          <ShieldCheck size={13} />
          Card details never stored
        </span>
        <span className="trust-badge">
          <Zap size={13} />
          Simulated gateway
        </span>
      </div>
    </div>
  );
}
