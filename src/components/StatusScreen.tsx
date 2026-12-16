import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { MAX_ATTEMPTS, usePaymentStore } from '../store/paymentStore';
import type { FailureKind, PaymentStatus } from '../types';
import { formatMoney } from '../utils/amount';
import { formatDateTime, shortId } from '../utils/format';
import { fadeRise, motionTokens, springs, staggerContainer } from '../utils/motion';

type ResultVariant = 'success' | 'declined' | 'timeout' | 'network';

const RESULT_META: Record<ResultVariant, { title: string; lead: string; tone: string }> = {
  success: {
    title: 'Payment successful',
    lead: 'The gateway approved your payment.',
    tone: 'success',
  },
  declined: {
    title: 'Payment failed',
    lead: 'The issuer declined this payment.',
    tone: 'danger',
  },
  timeout: {
    title: 'Payment timed out',
    lead: "The gateway didn't answer within 6 seconds.",
    tone: 'warning',
  },
  network: {
    title: 'Connection problem',
    lead: "We couldn't reach the payment network.",
    tone: 'danger',
  },
};

function resolveVariant(status: PaymentStatus, failureKind: FailureKind | null): ResultVariant {
  if (status === 'success') return 'success';
  if (status === 'timeout') return 'timeout';
  if (failureKind === 'network') return 'network';
  return 'declined';
}

const iconDraw = {
  hidden: { pathLength: 0, opacity: 0 },
  visible: {
    pathLength: 1,
    opacity: 1,
    transition: { duration: 0.55, ease: motionTokens.easing.smooth, delay: 0.1 },
  },
};

/** Result glyph whose strokes draw themselves in. */
function ResultIcon({ variant }: { variant: ResultVariant }) {
  return (
    <motion.span
      className="status-panel__icon"
      data-tone={RESULT_META[variant].tone}
      initial={{ scale: 0.6, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={springs.bouncy}
      aria-hidden="true"
    >
      <motion.svg
        initial="hidden"
        animate="visible"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {variant === 'success' && <motion.path variants={iconDraw} d="M5 12.5l4.5 4.5L19 7.5" />}
        {variant === 'declined' && (
          <>
            <motion.path variants={iconDraw} d="M7 7l10 10" />
            <motion.path variants={iconDraw} d="M17 7L7 17" />
          </>
        )}
        {variant === 'timeout' && (
          <>
            <motion.circle variants={iconDraw} cx="12" cy="12" r="8.5" />
            <motion.path variants={iconDraw} d="M12 7.5V12l3 2" />
          </>
        )}
        {variant === 'network' && (
          <>
            <motion.path variants={iconDraw} d="M3 3l18 18" />
            <motion.path variants={iconDraw} d="M8.5 15.5a5 5 0 0 1 7 0" />
            <motion.path variants={iconDraw} d="M5 12a10 10 0 0 1 4-2.3" />
            <motion.path variants={iconDraw} d="M15 9.7a10 10 0 0 1 4 2.3" />
            <motion.path variants={iconDraw} d="M12 19h.01" />
          </>
        )}
      </motion.svg>
    </motion.span>
  );
}

/** One-shot celebratory particles on success. Disabled for reduced motion. */
function SuccessBurst() {
  const reduceMotion = useReducedMotion();
  if (reduceMotion) return null;

  const dots = Array.from({ length: 12 }, (_, index) => {
    const angle = (index / 12) * Math.PI * 2;
    return {
      x: Math.cos(angle) * 76,
      y: Math.sin(angle) * 76,
      delay: 0.1 + (index % 4) * 0.03,
    };
  });

  return (
    <span className="burst" aria-hidden="true">
      {dots.map((dot, index) => (
        <motion.span
          key={index}
          className="burst__dot"
          initial={{ x: 0, y: 0, opacity: 0, scale: 0.4 }}
          animate={{ x: dot.x, y: dot.y, opacity: [0, 1, 0], scale: [0.4, 1, 0.2] }}
          transition={{ duration: 0.9, delay: dot.delay, ease: 'easeOut' }}
        />
      ))}
    </span>
  );
}

/** Three-segment indicator showing where the retry budget stands. */
function AttemptMeter({ attempt }: { attempt: number }) {
  return (
    <span className="attempt-meter" aria-hidden="true">
      {Array.from({ length: MAX_ATTEMPTS }, (_, index) => (
        <motion.span
          key={index}
          className="attempt-meter__segment"
          initial={false}
          animate={{ opacity: index < attempt ? 1 : 0.25 }}
          transition={springs.snappy}
        />
      ))}
    </span>
  );
}

function AttemptPill({ attempt }: { attempt: number }) {
  return (
    <span className="status-panel__attempt-row">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={attempt}
          className="status-panel__attempt"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.16 }}
        >
          Attempt {attempt} of {MAX_ATTEMPTS}
        </motion.span>
      </AnimatePresence>
      <AttemptMeter attempt={attempt} />
    </span>
  );
}

/** Appears after a few seconds so slow networks never feel frozen. */
function SlowNetworkHint() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => setVisible(true), 3000);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.p
          className="status-panel__hint"
          role="status"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          Still waiting for the gateway – a slow network can add a few seconds.
        </motion.p>
      )}
    </AnimatePresence>
  );
}

interface StatusScreenProps {
  onRetry: () => void;
  onEditDetails: () => void;
  onStartOver: () => void;
}

/**
 * The "stage" while a payment is running or has settled: processing,
 * success, decline, timeout or network error – each with its own actions.
 */
export function StatusScreen({ onRetry, onEditDetails, onStartOver }: StatusScreenProps) {
  const status = usePaymentStore((state) => state.status);
  const attempt = usePaymentStore((state) => state.attempt);
  const failureKind = usePaymentStore((state) => state.failureKind);
  const failureReason = usePaymentStore((state) => state.failureReason);
  const transactionId = usePaymentStore((state) => state.transactionId);
  const activeAmount = usePaymentStore((state) => state.activeAmount);
  const activeCurrency = usePaymentStore((state) => state.activeCurrency);
  const settledAt = usePaymentStore(
    (state) => state.history.find((entry) => entry.id === state.transactionId)?.timestamp,
  );

  const headingRef = useRef<HTMLHeadingElement>(null);

  // Never lose the user's place after a state transition.
  useEffect(() => {
    headingRef.current?.focus();
  }, [status]);

  const amountLabel =
    activeAmount !== null && activeCurrency ? formatMoney(activeAmount, activeCurrency) : null;

  if (status === 'processing') {
    return (
      <motion.div
        className="status-panel status-panel--processing"
        aria-busy="true"
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
      >
        <motion.div className="processing-orbit" variants={fadeRise} aria-hidden="true">
          <span className="processing-orbit__ring" />
          <span className="processing-orbit__ring processing-orbit__ring--inner" />
          <span className="processing-orbit__core" />
        </motion.div>

        <motion.h2 ref={headingRef} tabIndex={-1} className="status-panel__title" variants={fadeRise}>
          Processing payment
        </motion.h2>

        {amountLabel && (
          <motion.p className="status-panel__amount" variants={fadeRise}>
            {amountLabel}
          </motion.p>
        )}

        <motion.p className="status-panel__text" variants={fadeRise}>
          Contacting the payment gateway…
        </motion.p>

        {attempt > 1 && (
          <motion.div variants={fadeRise}>
            <AttemptPill attempt={attempt} />
          </motion.div>
        )}

        <SlowNetworkHint />

        {transactionId && (
          <motion.p className="status-panel__meta" variants={fadeRise}>
            Transaction <span className="mono">{shortId(transactionId)}</span>
          </motion.p>
        )}
      </motion.div>
    );
  }

  const variant = resolveVariant(status, failureKind);
  const meta = RESULT_META[variant];
  const isSuccess = variant === 'success';
  const canRetry = attempt < MAX_ATTEMPTS;

  return (
    <motion.div
      className="status-panel"
      data-tone={meta.tone}
      variants={staggerContainer}
      initial="hidden"
      animate="visible"
    >
      <motion.div className="status-panel__icon-wrap" variants={fadeRise}>
        <ResultIcon variant={variant} />
        {isSuccess && <SuccessBurst />}
      </motion.div>

      <motion.h2 ref={headingRef} tabIndex={-1} className="status-panel__title" variants={fadeRise}>
        {meta.title}
      </motion.h2>

      {amountLabel && (
        <motion.p className="status-panel__amount" variants={fadeRise}>
          {amountLabel}
        </motion.p>
      )}

      <motion.p className="status-panel__text" variants={fadeRise}>
        {failureReason ?? meta.lead}
      </motion.p>

      {!isSuccess && (
        <motion.div variants={fadeRise}>
          <AttemptPill attempt={attempt} />
        </motion.div>
      )}

      {!isSuccess && !canRetry && (
        <motion.p className="status-panel__final" variants={fadeRise}>
          You&apos;ve reached the maximum of {MAX_ATTEMPTS} attempts for this payment.
        </motion.p>
      )}

      <motion.dl className="status-panel__facts" variants={fadeRise}>
        {transactionId && (
          <div>
            <dt>Transaction</dt>
            <dd className="mono" title={transactionId}>
              {shortId(transactionId)}
            </dd>
          </div>
        )}
        {isSuccess && settledAt && (
          <div>
            <dt>Time</dt>
            <dd>{formatDateTime(settledAt)}</dd>
          </div>
        )}
      </motion.dl>

      <motion.div className="status-panel__actions" variants={fadeRise}>
        {isSuccess ? (
          <motion.button
            type="button"
            className="btn btn--primary"
            onClick={onStartOver}
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.985 }}
            transition={springs.snappy}
          >
            Make another payment
          </motion.button>
        ) : canRetry ? (
          <>
            <motion.button
              type="button"
              className="btn btn--primary"
              onClick={onRetry}
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.985 }}
              transition={springs.snappy}
            >
              Retry payment
            </motion.button>
            <motion.button
              type="button"
              className="btn btn--ghost"
              onClick={onEditDetails}
              whileTap={{ scale: 0.985 }}
              transition={springs.snappy}
            >
              Edit details
            </motion.button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn--ghost" disabled>
              Retry payment
            </button>
            <motion.button
              type="button"
              className="btn btn--primary"
              onClick={onStartOver}
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.985 }}
              transition={springs.snappy}
            >
              Start a new payment
            </motion.button>
          </>
        )}
      </motion.div>
    </motion.div>
  );
}
