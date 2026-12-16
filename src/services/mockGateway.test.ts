import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PaymentPayload } from '../types';
import {
  GATEWAY_LATENCY_MS,
  GATEWAY_TIMEOUT_LATENCY_MS,
  processPayment,
} from './mockGateway';
import { GatewayTimeoutError } from './gatewayErrors';

const PAYLOAD: PaymentPayload = {
  transactionId: 'tx-1',
  attempt: 1,
  amount: 100,
  currency: 'INR',
  cardholderName: 'Ada Lovelace',
  cardNumber: '4242424242424242',
  expiry: '12/27',
  cvv: '123',
};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('processPayment', () => {
  it('resolves with success after the normal latency', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.1); // < 0.6 → success

    const promise = processPayment(PAYLOAD);
    await vi.advanceTimersByTimeAsync(GATEWAY_LATENCY_MS);

    await expect(promise).resolves.toEqual({ status: 'success', transactionId: 'tx-1' });
  });

  it('resolves with a failure reason after the normal latency', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.7); // 0.6–0.85 → failure

    const promise = processPayment(PAYLOAD);
    await vi.advanceTimersByTimeAsync(GATEWAY_LATENCY_MS);

    const outcome = await promise;
    expect(outcome.status).toBe('failed');
    expect(outcome.reason).toBeTruthy();
  });

  it('only answers the timeout branch after 8 seconds', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.95); // > 0.85 → timeout

    const promise = processPayment(PAYLOAD);
    const settled = vi.fn();
    promise.then(settled, settled);

    await vi.advanceTimersByTimeAsync(GATEWAY_LATENCY_MS);
    expect(settled).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(GATEWAY_TIMEOUT_LATENCY_MS - GATEWAY_LATENCY_MS);
    await expect(promise).rejects.toBeInstanceOf(GatewayTimeoutError);
  });

  it('rejects with an AbortError and clears its timer when aborted', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.1);

    const controller = new AbortController();
    const promise = processPayment(PAYLOAD, controller.signal);
    controller.abort();

    await expect(promise).rejects.toMatchObject({ name: 'AbortError' });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('rejects immediately when the signal is already aborted', async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(processPayment(PAYLOAD, controller.signal)).rejects.toMatchObject({
      name: 'AbortError',
    });
  });
});
