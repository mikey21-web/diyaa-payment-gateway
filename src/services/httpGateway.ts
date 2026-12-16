import type { GatewayOutcome, PaymentPayload } from '../types';
import { GatewayRequestError, GatewayTimeoutError } from './gatewayErrors';

interface SuccessBody {
  status: 'success';
  transactionId: string;
}

interface FailureBody {
  status: 'failed';
  reason: string;
  transactionId: string;
}

interface TimeoutBody {
  status: 'timeout';
  message: string;
  transactionId: string;
}

type PayBody = SuccessBody | FailureBody | TimeoutBody;

const FALLBACK_MESSAGES: Record<number, string> = {
  400: 'Some payment details were rejected. Check the form and try again.',
  409: 'This payment changed on the server. Start a new payment.',
  429: 'Too many attempts. Please wait a minute and try again.',
};

/**
 * HTTP implementation of the gateway, talking to the diyaa API
 * (`POST /api/pay`). The caller still owns the 6 second AbortController
 * deadline, so timeouts behave exactly like the in-browser mock.
 */
export function createHttpGateway(baseUrl: string) {
  const payUrl = `${baseUrl.replace(/\/+$/, '')}/api/pay`;

  return async function processPayment(
    payload: PaymentPayload,
    signal?: AbortSignal,
  ): Promise<GatewayOutcome> {
    const response = await fetch(payUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal,
    });

    let body: PayBody | undefined;
    try {
      body = (await response.json()) as PayBody;
    } catch {
      body = undefined;
    }

    if (response.status === 200 && body?.status === 'success') {
      return { status: 'success', transactionId: body.transactionId };
    }

    if (response.status === 200 && body?.status === 'failed') {
      return { status: 'failed', transactionId: body.transactionId, reason: body.reason };
    }

    if (response.status === 504) {
      throw new GatewayTimeoutError(
        body?.status === 'timeout' ? body.message : undefined,
      );
    }

    throw new GatewayRequestError(
      FALLBACK_MESSAGES[response.status] ??
        'We could not reach the payment gateway. Check your connection and try again.',
    );
  };
}
