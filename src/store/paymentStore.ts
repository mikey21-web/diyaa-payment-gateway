import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  AttemptRecord,
  Currency,
  FailureKind,
  PaymentSettlement,
  PaymentStatus,
  Transaction,
} from '../types';

/** Retries allowed per transaction (first attempt included). */
export const MAX_ATTEMPTS = 3;

/** Keeps localStorage bounded – the oldest entries fall off. */
const MAX_HISTORY_ENTRIES = 50;

interface PaymentFlowState {
  status: PaymentStatus;
  transactionId: string | null;
  attempt: number;
  failureKind: FailureKind | null;
  failureReason: string | null;
  /** Amount/currency of the payment in flight, for the processing screen. */
  activeAmount: number | null;
  activeCurrency: Currency | null;
  history: Transaction[];

  /** Starts a brand-new transaction (attempt 1). */
  beginPayment: (transactionId: string, amount: number, currency: Currency) => void;
  /** Moves the *same* transaction to its next attempt. */
  beginRetry: () => void;
  /** Records the outcome of the current attempt. */
  settlePayment: (settlement: PaymentSettlement) => void;
  /** Back to idle (keeps history). */
  resetPayment: () => void;
  clearHistory: () => void;
}

const idleFlow = {
  status: 'idle' as PaymentStatus,
  transactionId: null,
  attempt: 0,
  failureKind: null,
  failureReason: null,
  activeAmount: null,
  activeCurrency: null,
};

/**
 * Single source of truth for the payment lifecycle and transaction history.
 *
 * Zustand was chosen over Redux Toolkit because the shared state is small
 * (a state machine + a list) and Zustand gives us `persist` for the history
 * in one line, without providers/actions/slices boilerplate.
 */
export const usePaymentStore = create<PaymentFlowState>()(
  persist(
    (set) => ({
      ...idleFlow,
      history: [],

      beginPayment: (transactionId, amount, currency) =>
        set({
          ...idleFlow,
          status: 'processing',
          transactionId,
          attempt: 1,
          activeAmount: amount,
          activeCurrency: currency,
        }),

      beginRetry: () =>
        set((state) => {
          if (state.status === 'processing' || state.attempt >= MAX_ATTEMPTS) return state;
          return {
            status: 'processing',
            attempt: state.attempt + 1,
            failureKind: null,
            failureReason: null,
          };
        }),

      settlePayment: (settlement) =>
        set((state) => {
          if (state.status !== 'processing') return state;

          const attemptStatus =
            settlement.failureKind === 'network' ? 'network-error' : settlement.status;
          const attemptRecord: AttemptRecord = {
            attempt: state.attempt,
            status: attemptStatus,
            reason: settlement.failureReason ?? undefined,
            timestamp: new Date().toISOString(),
          };

          const existing = state.history.find((entry) => entry.id === settlement.transactionId);
          const previousAttempts = existing?.attempts ?? [];
          const lastAttempt = previousAttempts.at(-1);
          // A retry updates the same entry: replace the last record if the
          // same attempt somehow settles twice, otherwise append.
          const attempts =
            lastAttempt?.attempt === attemptRecord.attempt
              ? [...previousAttempts.slice(0, -1), attemptRecord]
              : [...previousAttempts, attemptRecord];

          const entry: Transaction = {
            id: settlement.transactionId,
            amount: settlement.amount,
            currency: settlement.currency,
            status: settlement.status,
            failureKind: settlement.failureKind ?? undefined,
            failureReason: settlement.failureReason ?? undefined,
            timestamp: attemptRecord.timestamp,
            cardLast4: settlement.cardLast4,
            cardType: settlement.cardType,
            cardholderName: settlement.cardholderName,
            attempts,
          };

          return {
            status: settlement.status,
            failureKind: settlement.failureKind,
            failureReason: settlement.failureReason,
            history: [entry, ...state.history.filter((item) => item.id !== entry.id)].slice(
              0,
              MAX_HISTORY_ENTRIES,
            ),
          };
        }),

      resetPayment: () => set({ ...idleFlow }),

      clearHistory: () => set({ history: [] }),
    }),
    {
      name: 'paylane.payment-history',
      version: 1,
      // Only the history is persisted. Card details and the in-flight
      // payment never touch localStorage.
      partialize: (state) => ({ history: state.history }),
    },
  ),
);
