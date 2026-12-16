import { createApp } from '../src/app.js';
import type { AppConfig, GatewayTimings, RateLimitConfig } from '../src/config.js';
import type { Runtime } from '../src/runtime.js';

export interface TestConfigOverrides {
  clientOrigins?: string[];
  gateway?: Partial<GatewayTimings>;
  maxAttempts?: number;
  rateLimit?: Partial<RateLimitConfig>;
}

export interface TestAppOptions {
  /** Values returned by runtime.random, in order (then 0.1 forever). */
  randoms?: number[];
  config?: TestConfigOverrides;
}

/**
 * Builds the real Express app with a deterministic runtime:
 * randomness is scripted and sleeps resolve instantly (recording the
 * requested delay so tests can assert the 2s / 8s timings).
 */
export function createTestContext(options: TestAppOptions = {}) {
  const randomQueue = [...(options.randoms ?? [0.1])];
  const delays: number[] = [];
  const logs: Array<{ event: string; meta?: Record<string, unknown> }> = [];

  const runtime: Runtime = {
    random: () => randomQueue.shift() ?? 0.1,
    sleep: async (ms) => {
      delays.push(ms);
    },
    now: () => Date.now(),
    log: (event, meta) => {
      logs.push({ event, meta });
    },
  };

  const config: AppConfig = {
    port: 0,
    clientOrigins: options.config?.clientOrigins ?? ['http://localhost:5173'],
    gateway: { normalMs: 2000, timeoutMs: 8000, ...options.config?.gateway },
    maxAttempts: options.config?.maxAttempts ?? 3,
    rateLimit: { windowMs: 60_000, max: 100, ...options.config?.rateLimit },
    trustProxy: false,
  };

  return {
    app: createApp({ config, runtime }),
    config,
    delays,
    logs,
  };
}

/** A future MM/YY expiry so tests never rot. */
export function futureExpiry(years = 3, now = new Date()): string {
  const date = new Date(now.getFullYear() + years, now.getMonth(), 1);
  return `${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getFullYear()).slice(-2)}`;
}

/** Valid payment body; override one field per test. */
export function basePayment(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    transactionId: 'tx_0123456789',
    attempt: 1,
    amount: 1250.5,
    currency: 'INR',
    cardholderName: 'Ada Lovelace',
    cardNumber: '4242424242424242',
    expiry: futureExpiry(),
    cvv: '123',
    ...overrides,
  };
}
