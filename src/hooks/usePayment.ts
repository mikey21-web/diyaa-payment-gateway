import { useCallback, useRef } from 'react';
import { MAX_ATTEMPTS, usePaymentStore } from '../store/paymentStore';
import { isTimeoutError, userMessageFor } from '../services/gatewayErrors';
import { processPayment } from '../services/paymentGateway';
import type { PaymentFormValues, PaymentPayload, PaymentSettlement } from '../types';
import { parseAmount } from '../utils/amount';
import { detectCardType, lastFour } from '../utils/card';
import { createTransactionId } from '../utils/id';

/** Client-side deadline: the gateway request is aborted after 6 seconds. */
export const PAYMENT_TIMEOUT_MS = 6000;

/** Friendly copy – raw errors never reach the user. */
const TIMEOUT_REASON = "We didn't get a response from the gateway within 6 seconds.";
const NETWORK_REASON = 'We could not reach the payment network. Check your connection and try again.';
const DEFAULT_DECLINE_REASON = 'The payment was declined by the issuer.';

interface UsePaymentApi {
  submitPayment: (values: PaymentFormValues) => void;
  retryPayment: () => void;
  startOver: () => void;
}

/**
 * Drives one payment attempt end to end:
 *  1. calls the mock gateway with an AbortSignal,
 *  2. aborts the request after 6 seconds (timeout),
 *  3. translates every outcome (success / decline / timeout / network error)
 *     into a settlement recorded by the store.
 *
 * The transaction id lives in a ref for the whole payment so retries reuse it.
 */
export function usePayment(): UsePaymentApi {
  const activePayloadRef = useRef<PaymentPayload | null>(null);

  const runAttempt = useCallback(async (payload: PaymentPayload) => {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), PAYMENT_TIMEOUT_MS);

    const settlementBase = {
      transactionId: payload.transactionId,
      amount: payload.amount,
      currency: payload.currency,
      cardLast4: lastFour(payload.cardNumber),
      cardType: detectCardType(payload.cardNumber),
      cardholderName: payload.cardholderName,
    };

    try {
      const outcome = await processPayment(payload, controller.signal);

      const settlement: PaymentSettlement =
        outcome.status === 'success'
          ? { ...settlementBase, status: 'success', failureKind: null, failureReason: null }
          : {
              ...settlementBase,
              status: 'failed',
              failureKind: 'declined',
              failureReason: outcome.reason ?? DEFAULT_DECLINE_REASON,
            };

      usePaymentStore.getState().settlePayment(settlement);
    } catch (error) {
      // A timeout (our 6s abort or a 504) is an unknown result, not a
      // decline; anything else is a request-level failure. Both get
      // friendly, distinct messages – never raw errors.
      const settlement: PaymentSettlement = isTimeoutError(error)
        ? {
            ...settlementBase,
            status: 'timeout',
            failureKind: 'timeout',
            failureReason: TIMEOUT_REASON,
          }
        : {
            ...settlementBase,
            status: 'failed',
            failureKind: 'network',
            failureReason: userMessageFor(error, NETWORK_REASON),
          };

      usePaymentStore.getState().settlePayment(settlement);
    } finally {
      window.clearTimeout(timeoutId);
    }
  }, []);

  const submitPayment = useCallback(
    (values: PaymentFormValues) => {
      const state = usePaymentStore.getState();
      // Double-submit guard (button is disabled too, but never rely on UI alone).
      if (state.status === 'processing') return;

      const payload: PaymentPayload = {
        transactionId: createTransactionId(),
        attempt: 1,
        amount: parseAmount(values.amount),
        currency: values.currency,
        cardholderName: values.cardholderName.trim(),
        cardNumber: values.cardNumber,
        expiry: values.expiry,
        cvv: values.cvv,
      };

      activePayloadRef.current = payload;
      state.beginPayment(payload.transactionId, payload.amount, payload.currency);
      void runAttempt(payload);
    },
    [runAttempt],
  );

  const retryPayment = useCallback(() => {
    const state = usePaymentStore.getState();
    const active = activePayloadRef.current;
    if (!active || state.status === 'processing' || state.attempt >= MAX_ATTEMPTS) return;

    const payload: PaymentPayload = { ...active, attempt: state.attempt + 1 };
    activePayloadRef.current = payload;
    state.beginRetry();
    void runAttempt(payload);
  }, [runAttempt]);

  const startOver = useCallback(() => {
    activePayloadRef.current = null;
    usePaymentStore.getState().resetPayment();
  }, []);

  return { submitPayment, retryPayment, startOver };
}
