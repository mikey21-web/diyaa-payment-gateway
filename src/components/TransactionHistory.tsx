import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { usePaymentStore } from '../store/paymentStore';
import { formatMoney } from '../utils/amount';
import { formatDateTime, shortId } from '../utils/format';
import { motionTokens, springs } from '../utils/motion';
import { StatusBadge } from './StatusBadge';
import { TransactionDetails } from './TransactionDetails';

/**
 * Persisted transaction list. Clicking a row expands its details inline.
 * "Clear" asks for a second click instead of using a blocking confirm().
 */
export function TransactionHistory() {
  const history = usePaymentStore((state) => state.history);
  const clearHistory = usePaymentStore((state) => state.clearHistory);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmingClear, setConfirmingClear] = useState(false);

  useEffect(() => {
    if (!confirmingClear) return;
    const id = window.setTimeout(() => setConfirmingClear(false), 4000);
    return () => window.clearTimeout(id);
  }, [confirmingClear]);

  const handleClear = () => {
    if (!confirmingClear) {
      setConfirmingClear(true);
      return;
    }
    clearHistory();
    setSelectedId(null);
    setConfirmingClear(false);
  };

  return (
    <section className="history" aria-labelledby="history-heading">
      <header className="history__header">
        <div>
          <h2 id="history-heading">Transaction history</h2>
          <p className="history__subtitle">
            {history.length === 0
              ? 'Stored locally in your browser'
              : `${history.length} payment${history.length === 1 ? '' : 's'} saved in this browser`}
          </p>
        </div>
        {history.length > 0 && (
          <button
            type="button"
            className="history__clear"
            onClick={handleClear}
            data-confirming={confirmingClear || undefined}
          >
            {confirmingClear ? 'Confirm clear?' : 'Clear'}
          </button>
        )}
      </header>

      {history.length === 0 ? (
        <p className="history__empty">
          No payments yet. Completed, failed and timed-out payments will appear here.
        </p>
      ) : (
        <ul className="history__list">
          {history.map((transaction) => {
            const expanded = selectedId === transaction.id;
            const badgeStatus =
              transaction.failureKind === 'network' ? 'network-error' : transaction.status;

            return (
              <motion.li
                key={transaction.id}
                className="history__item"
                layout
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={springs.gentle}
              >
                <button
                  type="button"
                  className="history__row"
                  onClick={() => setSelectedId(expanded ? null : transaction.id)}
                  aria-expanded={expanded}
                  aria-controls={expanded ? `tx-details-${transaction.id}` : undefined}
                >
                  <span className="history__amount">
                    {formatMoney(transaction.amount, transaction.currency)}
                  </span>
                  <StatusBadge status={badgeStatus} />
                  <span className="history__meta">
                    {shortId(transaction.id)}
                    <span aria-hidden="true"> · </span>
                    {formatDateTime(transaction.timestamp)}
                  </span>
                  <motion.span
                    className="history__chevron"
                    aria-hidden="true"
                    animate={{ rotate: expanded ? 180 : 0 }}
                    transition={{ duration: motionTokens.duration.fast }}
                  >
                    ⌄
                  </motion.span>
                </button>

                <AnimatePresence initial={false}>
                  {expanded && (
                    <motion.div
                      key="details"
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: motionTokens.duration.fast }}
                    >
                      <TransactionDetails transaction={transaction} />
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
