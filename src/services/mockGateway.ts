import type { GatewayOutcome, PaymentPayload } from '../types';

/**
 * Mock payment gateway.
 *
 * Stands in for a real PSP (Stripe, Razorpay, ...). It accepts a payment
 * payload plus an AbortSignal and resolves after a simulated network delay.
 * Outcomes are randomised exactly like the assignment describes:
 *
 *   success ≈ 60% · failure ≈ 25% · timeout ≈ 15% (answers after 8s)
 *
 * The caller aborts after 6 seconds, so a timeout outcome is never actually
 * delivered – the AbortSignal rejects first. The 8s timer is cleared on abort.
 */

export const GATEWAY_LATENCY_MS = 2000;
export const GATEWAY_TIMEOUT_LATENCY_MS = 8000;

export const SUCCESS_PROBABILITY = 0.6;
export const FAILURE_PROBABILITY = 0.25;

export const FAILURE_REASONS = [
  'Insufficient funds',
  'Card declined by issuer',
  'Transaction limit exceeded',
  'Card is blocked for online payments',
] as const;

/** Thrown by the mock gateway when its own (delayed) response times out. */
export class GatewayTimeoutError extends Error {
  constructor(message = 'The payment gateway did not respond in time') {
    super(message);
    this.name = 'GatewayTimeoutError';
  }
}

type SimulatedOutcome = 'success' | 'failed' | 'timeout';

function pickOutcome(): SimulatedOutcome {
  const roll = Math.random();
  if (roll < SUCCESS_PROBABILITY) return 'success';
  if (roll < SUCCESS_PROBABILITY + FAILURE_PROBABILITY) return 'failed';
  return 'timeout';
}

function pickFailureReason(): string {
  const index = Math.floor(Math.random() * FAILURE_REASONS.length);
  return FAILURE_REASONS[index];
}

/** Environment-safe AbortError check (browser, jsdom and node). */
export function isAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name?: unknown }).name === 'AbortError'
  );
}

function abortReason(signal?: AbortSignal): unknown {
  return signal?.reason ?? new DOMException('The payment was cancelled', 'AbortError');
}

export function processPayment(
  payload: PaymentPayload,
  signal?: AbortSignal,
): Promise<GatewayOutcome> {
  return new Promise<GatewayOutcome>((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortReason(signal));
      return;
    }

    const outcome = pickOutcome();
    const delay = outcome === 'timeout' ? GATEWAY_TIMEOUT_LATENCY_MS : GATEWAY_LATENCY_MS;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const onAbort = () => {
      if (timer !== undefined) clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      reject(abortReason(signal));
    };
    signal?.addEventListener('abort', onAbort, { once: true });

    timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);

      if (outcome === 'success') {
        resolve({ status: 'success', transactionId: payload.transactionId });
      } else if (outcome === 'failed') {
        resolve({
          status: 'failed',
          transactionId: payload.transactionId,
          reason: pickFailureReason(),
        });
      } else {
        reject(new GatewayTimeoutError());
      }
    }, delay);
  });
}
