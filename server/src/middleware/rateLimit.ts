import type { RequestHandler } from 'express';

export interface RateLimitOptions {
  windowMs: number;
  max: number;
  now?: () => number;
}

interface Window {
  count: number;
  resetAt: number;
}

/**
 * Minimal fixed-window rate limiter (per IP).
 *
 * Process-local on purpose: enough to protect a single-instance demo, and
 * the README notes that a shared store (Redis) is needed when scaling out.
 */
export function createRateLimiter({
  windowMs,
  max,
  now = Date.now,
}: RateLimitOptions): RequestHandler {
  const windows = new Map<string, Window>();

  const prune = (current: number) => {
    if (windows.size < 5000) return;
    for (const [key, window] of windows) {
      if (window.resetAt <= current) windows.delete(key);
    }
  };

  return (req, res, next) => {
    const key = req.ip ?? 'unknown';
    const current = now();
    prune(current);

    const window = windows.get(key);
    if (!window || window.resetAt <= current) {
      windows.set(key, { count: 1, resetAt: current + windowMs });
      next();
      return;
    }

    if (window.count >= max) {
      const retryAfter = Math.max(1, Math.ceil((window.resetAt - current) / 1000));
      res.setHeader('Retry-After', String(retryAfter));
      res.status(429).json({
        status: 'error',
        code: 'RATE_LIMITED',
        message: 'Too many payment attempts. Please wait a moment and try again.',
      });
      return;
    }

    window.count += 1;
    next();
  };
}
