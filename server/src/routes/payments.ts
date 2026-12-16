import { createHash } from 'node:crypto';
import { Router } from 'express';
import type { AppConfig } from '../config.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import type { Runtime } from '../runtime.js';
import { pickFailureReason, pickOutcome } from '../services/gateway.js';
import { lastFour, maskCardNumber } from '../utils/card.js';
import { ApiError, isAbortError } from '../utils/errors.js';
import { TtlMap } from '../utils/ttlMap.js';
import {
  createPaymentSchema,
  fieldErrors,
  type PaymentInput,
} from '../utils/validation.js';

/** Idempotency records outlive any realistic retry window. */
const IDEMPOTENCY_TTL_MS = 30 * 60 * 1000;
const IDEMPOTENCY_MAX_ENTRIES = 2000;

interface StoredResult {
  fingerprint: string;
  statusCode: number;
  body: unknown;
}

interface TransactionRecord {
  fingerprint: string;
}

export interface PaymentsRouterOptions {
  config: AppConfig;
  runtime: Runtime;
}

/**
 * `POST /api/pay` – the simulated payment gateway.
 *
 * The outcome is randomised per attempt (60% success / 25% failure /
 * 15% delayed timeout), but the *same* transaction id is reused across
 * retries. Requests are made idempotent on `(transactionId, attempt)`:
 * replaying an attempt returns the stored answer instead of charging (or
 * rolling) again, and changing the card details mid-transaction is a 409.
 */
export function createPaymentsRouter({ config, runtime }: PaymentsRouterOptions): Router {
  const router = Router();
  const schema = createPaymentSchema(config.maxAttempts);

  const idempotency = new TtlMap<StoredResult>({
    ttlMs: IDEMPOTENCY_TTL_MS,
    maxEntries: IDEMPOTENCY_MAX_ENTRIES,
    now: runtime.now,
  });
  const transactions = new TtlMap<TransactionRecord>({
    ttlMs: IDEMPOTENCY_TTL_MS,
    maxEntries: IDEMPOTENCY_MAX_ENTRIES,
    now: runtime.now,
  });

  const rateLimiter = createRateLimiter({ ...config.rateLimit, now: runtime.now });

  router.post('/pay', rateLimiter, async (req, res) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      throw new ApiError(
        400,
        'VALIDATION_ERROR',
        'The payment details are invalid',
        fieldErrors(parsed.error.issues),
      );
    }

    const payment = parsed.data;
    const fingerprint = fingerprintPayment(payment);
    const idempotencyKey = `${payment.transactionId}:${payment.attempt}`;

    // 1. Exact replay of an attempt that already completed.
    const replay = idempotency.get(idempotencyKey);
    if (replay) {
      if (replay.fingerprint !== fingerprint) {
        throw new ApiError(
          409,
          'IDEMPOTENCY_CONFLICT',
          'This transaction ID and attempt were already used with different payment details',
        );
      }
      res.setHeader('Idempotent-Replay', 'true');
      res.status(replay.statusCode).json(replay.body);
      return;
    }

    // 2. Retries may change the attempt, never the card or amount.
    const knownTransaction = transactions.get(payment.transactionId);
    if (knownTransaction && knownTransaction.fingerprint !== fingerprint) {
      throw new ApiError(
        409,
        'TRANSACTION_CONFLICT',
        'This transaction ID belongs to a different payment. Start a new payment instead of editing the card details.',
      );
    }
    transactions.set(payment.transactionId, { fingerprint });

    // 3. Simulate the gateway: 2s for a normal answer, 8s for a timeout.
    const outcome = pickOutcome(runtime.random);
    const delayMs = outcome === 'timeout' ? config.gateway.timeoutMs : config.gateway.normalMs;

    const controller = new AbortController();
    res.on('close', () => {
      // The client hung up (frontend aborted at 6s) – stop the work.
      if (!res.writableEnded) controller.abort();
    });

    try {
      await runtime.sleep(delayMs, controller.signal);
    } catch (error) {
      if (isAbortError(error)) return; // nobody left to answer
      throw error;
    }

    const processedAt = new Date(runtime.now()).toISOString();
    const shared = {
      transactionId: payment.transactionId,
      attempt: payment.attempt,
      amount: payment.amount,
      currency: payment.currency,
      cardLast4: lastFour(payment.cardNumber),
      processedAt,
    };

    let statusCode: number;
    let body: Record<string, unknown>;

    if (outcome === 'success') {
      statusCode = 200;
      body = { status: 'success', ...shared };
    } else if (outcome === 'failed') {
      statusCode = 200;
      body = {
        status: 'failed',
        reason: pickFailureReason(runtime.random),
        ...shared,
      };
    } else {
      statusCode = 504;
      body = {
        status: 'timeout',
        message: 'The payment gateway did not respond in time',
        ...shared,
      };
    }

    idempotency.set(idempotencyKey, { fingerprint, statusCode, body });

    // Never log card numbers or CVVs – only the masked card and metadata.
    runtime.log('payment_attempt', {
      transactionId: payment.transactionId,
      attempt: payment.attempt,
      outcome,
      amount: payment.amount,
      currency: payment.currency,
      card: maskCardNumber(payment.cardNumber),
      processedAt,
    });

    res.status(statusCode).json(body);
  });

  return router;
}

/**
 * Stable digest of everything that identifies one payment. The attempt
 * number is deliberately excluded: retries must match, new payments must not.
 */
function fingerprintPayment(payment: PaymentInput): string {
  return createHash('sha256')
    .update(
      JSON.stringify({
        amount: payment.amount,
        currency: payment.currency,
        cardholderName: payment.cardholderName,
        cardNumber: payment.cardNumber,
        expiry: payment.expiry,
        cvv: payment.cvv,
      }),
    )
    .digest('hex');
}
