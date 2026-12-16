import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pickFailureReason, pickOutcome, sleep } from '../src/services/gateway.js';

const fixed = (value: number) => () => value;

describe('pickOutcome', () => {
  it('maps the roll to the documented 60 / 25 / 15 split', () => {
    expect(pickOutcome(fixed(0))).toBe('success');
    expect(pickOutcome(fixed(0.599))).toBe('success');
    expect(pickOutcome(fixed(0.6))).toBe('failed');
    expect(pickOutcome(fixed(0.849))).toBe('failed');
    expect(pickOutcome(fixed(0.85))).toBe('timeout');
    expect(pickOutcome(fixed(0.999))).toBe('timeout');
  });
});

describe('pickFailureReason', () => {
  it('always returns one of the known reasons', () => {
    expect(pickFailureReason(fixed(0))).toBe('Insufficient funds');
    expect(pickFailureReason(fixed(0.999))).toBe('Card is blocked for online payments');
  });
});

describe('sleep', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('resolves only after the requested delay', async () => {
    const promise = sleep(2000);
    const settled = vi.fn();
    promise.then(settled);

    await vi.advanceTimersByTimeAsync(1999);
    expect(settled).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    await expect(promise).resolves.toBeUndefined();
  });

  it('rejects with an AbortError when the signal fires', async () => {
    const controller = new AbortController();
    const promise = sleep(5000, controller.signal);
    const settled = promise.catch((error: unknown) => error);

    controller.abort();
    const error = await settled;
    expect(error).toMatchObject({ name: 'AbortError' });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('rejects immediately for an already-aborted signal', async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(sleep(5000, controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
  });
});
