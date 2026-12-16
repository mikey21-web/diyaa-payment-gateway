import { beforeEach, describe, expect, it } from 'vitest';
import type { PaymentSettlement } from '../types';
import { MAX_ATTEMPTS, usePaymentStore } from './paymentStore';

const settlement = (overrides: Partial<PaymentSettlement> = {}): PaymentSettlement => ({
  transactionId: 'tx-1',
  status: 'failed',
  failureKind: 'declined',
  failureReason: 'Insufficient funds',
  amount: 250,
  currency: 'INR',
  cardLast4: '4242',
  cardType: 'visa',
  cardholderName: 'Ada Lovelace',
  ...overrides,
});

beforeEach(() => {
  usePaymentStore.setState({
    status: 'idle',
    transactionId: null,
    attempt: 0,
    failureKind: null,
    failureReason: null,
    activeAmount: null,
    activeCurrency: null,
    history: [],
  });
});

describe('payment lifecycle store', () => {
  it('moves to processing on beginPayment', () => {
    usePaymentStore.getState().beginPayment('tx-1', 250, 'INR');
    const state = usePaymentStore.getState();
    expect(state.status).toBe('processing');
    expect(state.attempt).toBe(1);
    expect(state.activeAmount).toBe(250);
  });

  it('records a successful payment in history', () => {
    const store = usePaymentStore.getState();
    store.beginPayment('tx-1', 250, 'INR');
    store.settlePayment(settlement({ status: 'success', failureKind: null, failureReason: null }));

    const state = usePaymentStore.getState();
    expect(state.status).toBe('success');
    expect(state.history).toHaveLength(1);
    expect(state.history[0].attempts).toHaveLength(1);
  });

  it('upserts retries into the same history entry (no duplicates)', () => {
    const store = usePaymentStore.getState();
    store.beginPayment('tx-1', 250, 'INR');
    store.settlePayment(settlement());

    store.beginRetry();
    expect(usePaymentStore.getState().attempt).toBe(2);

    store.settlePayment(settlement({ status: 'success', failureKind: null, failureReason: null }));

    const state = usePaymentStore.getState();
    expect(state.history).toHaveLength(1);
    expect(state.history[0].status).toBe('success');
    expect(state.history[0].attempts.map((attempt) => attempt.attempt)).toEqual([1, 2]);
  });

  it(`never lets the attempt counter exceed ${MAX_ATTEMPTS}`, () => {
    const store = usePaymentStore.getState();
    store.beginPayment('tx-1', 250, 'INR');

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      store.settlePayment(settlement());
      store.beginRetry();
    }

    expect(usePaymentStore.getState().attempt).toBe(MAX_ATTEMPTS);
  });

  it('keeps only the last four card digits in history', () => {
    const store = usePaymentStore.getState();
    store.beginPayment('tx-1', 250, 'INR');
    store.settlePayment(settlement());

    const entry = usePaymentStore.getState().history[0];
    expect(entry.cardLast4).toBe('4242');
    expect(JSON.stringify(entry)).not.toContain('4242424242424242');
    expect(JSON.stringify(entry)).not.toContain('cvv');
  });

  it('maps a network failure to a network-error attempt', () => {
    const store = usePaymentStore.getState();
    store.beginPayment('tx-1', 250, 'INR');
    store.settlePayment(
      settlement({ failureKind: 'network', failureReason: 'We could not reach the payment network.' }),
    );

    const state = usePaymentStore.getState();
    expect(state.status).toBe('failed');
    expect(state.history[0].attempts[0].status).toBe('network-error');
  });

  it('ignores settlements that arrive while idle', () => {
    usePaymentStore.getState().settlePayment(settlement());
    expect(usePaymentStore.getState().history).toHaveLength(0);
  });

  it('clears history on demand', () => {
    const store = usePaymentStore.getState();
    store.beginPayment('tx-1', 250, 'INR');
    store.settlePayment(settlement());
    store.clearHistory();
    expect(usePaymentStore.getState().history).toHaveLength(0);
  });
});
