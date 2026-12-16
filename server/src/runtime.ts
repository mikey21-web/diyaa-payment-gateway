import { sleep } from './services/gateway.js';

/**
 * Side-effect boundary of the app. Routes depend on this interface instead
 * of touching timers / randomness / clock directly, so tests can inject
 * deterministic implementations.
 */
export interface Runtime {
  random: () => number;
  sleep: (ms: number, signal?: AbortSignal) => Promise<void>;
  now: () => number;
  log: (event: string, meta?: Record<string, unknown>) => void;
}

export const defaultRuntime: Runtime = {
  random: () => Math.random(),
  sleep,
  now: () => Date.now(),
  log: (event, meta) => {
    console.log(JSON.stringify({ level: 'info', event, ...meta }));
  },
};
