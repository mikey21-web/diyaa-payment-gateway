import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import type { Transaction } from '../types';
import { formatMoney } from '../utils/amount';
import { getCardConfig } from '../utils/card';
import { formatDateTime, formatTime } from '../utils/format';
import { springs } from '../utils/motion';
import { StatusBadge } from './StatusBadge';

/** Copies text to the clipboard with a short "Copied" confirmation. */
function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(id);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      // Clipboard permission denied – nothing useful to do in a demo.
    }
  };

  return (
    <button type="button" className="copy-btn" onClick={() => void copy()} aria-label="Copy transaction ID">
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}

interface TransactionDetailsProps {
  transaction: Transaction;
}

/** Expanded details for one history entry: metadata + per-attempt log. */
export function TransactionDetails({ transaction }: TransactionDetailsProps) {
  const badgeStatus = transaction.failureKind === 'network' ? 'network-error' : transaction.status;

  return (
    <div className="tx-details" id={`tx-details-${transaction.id}`}>
      <dl className="tx-details__grid">
        <div className="tx-details__wide">
          <dt>Transaction ID</dt>
          <dd className="mono">
            {transaction.id}
            <CopyButton value={transaction.id} />
          </dd>
        </div>
        <div>
          <dt>Amount</dt>
          <dd>{formatMoney(transaction.amount, transaction.currency)}</dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>
            <StatusBadge status={badgeStatus} />
          </dd>
        </div>
        <div>
          <dt>Card</dt>
          <dd>
            {getCardConfig(transaction.cardType).label} •••• {transaction.cardLast4}
          </dd>
        </div>
        <div>
          <dt>Cardholder</dt>
          <dd>{transaction.cardholderName}</dd>
        </div>
        <div>
          <dt>Last updated</dt>
          <dd>{formatDateTime(transaction.timestamp)}</dd>
        </div>
        {transaction.failureReason && (
          <div>
            <dt>Reason</dt>
            <dd>{transaction.failureReason}</dd>
          </div>
        )}
      </dl>

      <h4 className="tx-details__subheading">Attempts ({transaction.attempts.length})</h4>
      <motion.ol
        className="attempt-list"
        initial="hidden"
        animate="visible"
        variants={{ visible: { transition: { staggerChildren: 0.05 } } }}
      >
        {transaction.attempts.map((attempt) => (
          <motion.li
            key={attempt.attempt}
            className="attempt-list__item"
            variants={{
              hidden: { opacity: 0, x: -6 },
              visible: { opacity: 1, x: 0, transition: springs.gentle },
            }}
          >
            <span className="attempt-list__index">#{attempt.attempt}</span>
            <StatusBadge status={attempt.status} />
            <time dateTime={attempt.timestamp}>{formatTime(attempt.timestamp)}</time>
            {attempt.reason && <span className="attempt-list__reason">{attempt.reason}</span>}
          </motion.li>
        ))}
      </motion.ol>
    </div>
  );
}
