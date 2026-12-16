export interface GatewayTimings {
  normalMs: number;
  timeoutMs: number;
}

export interface RateLimitConfig {
  windowMs: number;
  max: number;
}

export interface AppConfig {
  port: number;
  /** Allowed browser origins. Use `*` to allow any origin. */
  clientOrigins: string[];
  gateway: GatewayTimings;
  maxAttempts: number;
  rateLimit: RateLimitConfig;
  trustProxy: boolean;
}

function positiveInt(raw: string | undefined, fallback: number): number {
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return {
    port: positiveInt(env.PORT, 4000),
    clientOrigins: (env.CLIENT_ORIGIN ?? 'http://localhost:5173')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    gateway: {
      normalMs: positiveInt(env.GATEWAY_NORMAL_DELAY_MS, 2000),
      timeoutMs: positiveInt(env.GATEWAY_TIMEOUT_DELAY_MS, 8000),
    },
    maxAttempts: positiveInt(env.MAX_ATTEMPTS, 3),
    rateLimit: {
      windowMs: positiveInt(env.RATE_LIMIT_WINDOW_MS, 60_000),
      max: positiveInt(env.RATE_LIMIT_MAX, 30),
    },
    trustProxy: env.TRUST_PROXY === 'true',
  };
}
