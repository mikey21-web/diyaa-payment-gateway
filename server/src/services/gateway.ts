export type GatewayOutcome = 'success' | 'failed' | 'timeout';

/** 60% success, 25% failure, the remaining 15% a delayed timeout. */
export const SUCCESS_PROBABILITY = 0.6;
export const FAILURE_PROBABILITY = 0.25;

export const FAILURE_REASONS = [
  'Insufficient funds',
  'Card declined by issuer',
  'Transaction limit exceeded',
  'Card is blocked for online payments',
] as const;

export function pickOutcome(random: () => number = Math.random): GatewayOutcome {
  const roll = random();
  if (roll < SUCCESS_PROBABILITY) return 'success';
  if (roll < SUCCESS_PROBABILITY + FAILURE_PROBABILITY) return 'failed';
  return 'timeout';
}

export function pickFailureReason(random: () => number = Math.random): string {
  const index = Math.min(
    Math.floor(random() * FAILURE_REASONS.length),
    FAILURE_REASONS.length - 1,
  );
  return FAILURE_REASONS[index] ?? 'Payment declined';
}

function abortReason(signal?: AbortSignal): unknown {
  if (signal?.reason !== undefined) return signal.reason;
  const error = new Error('The operation was aborted');
  error.name = 'AbortError';
  return error;
}

/** setTimeout-based delay that rejects with an AbortError when cancelled. */
export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortReason(signal));
      return;
    }

    let timer: ReturnType<typeof setTimeout> | undefined;

    const onAbort = () => {
      if (timer !== undefined) clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      reject(abortReason(signal));
    };

    signal?.addEventListener('abort', onAbort, { once: true });

    timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
  });
}
