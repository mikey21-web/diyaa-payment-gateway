import type { GatewayOutcome, PaymentPayload } from '../types';
import { createHttpGateway } from './httpGateway';
import { processPayment as mockProcessPayment } from './mockGateway';

/**
 * Chooses the gateway at build time:
 * - `VITE_API_BASE_URL` set → the deployed diyaa API
 * - otherwise → the in-browser mock (same outcomes, same timing)
 *
 * Both implementations accept an AbortSignal, so the 6s timeout handling
 * in usePayment is identical either way.
 */
const apiBaseUrl = import.meta.env.VITE_API_BASE_URL;

export const gatewayMode: 'api' | 'mock' = apiBaseUrl ? 'api' : 'mock';

export const processPayment: (
  payload: PaymentPayload,
  signal?: AbortSignal,
) => Promise<GatewayOutcome> = apiBaseUrl ? createHttpGateway(apiBaseUrl) : mockProcessPayment;
