import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PaymentPayload } from '../types';
import { GatewayRequestError, GatewayTimeoutError } from './gatewayErrors';
import { createHttpGateway } from './httpGateway';

const PAYLOAD: PaymentPayload = {
  transactionId: 'tx_0123456789',
  attempt: 1,
  amount: 1250.5,
  currency: 'INR',
  cardholderName: 'Ada Lovelace',
  cardNumber: '4242424242424242',
  expiry: '12/30',
  cvv: '123',
};

const gateway = createHttpGateway('https://api.diyaa.test');

function mockFetch(response: { status: number; json?: () => Promise<unknown> }) {
  const fetchMock = vi.fn().mockResolvedValue({
    json: async () => ({}),
    ...response,
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('createHttpGateway', () => {
  it('posts the payload to /api/pay and maps success', async () => {
    const fetchMock = mockFetch({
      status: 200,
      json: async () => ({ status: 'success', transactionId: 'tx_0123456789' }),
    });

    await expect(gateway(PAYLOAD)).resolves.toEqual({
      status: 'success',
      transactionId: 'tx_0123456789',
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.diyaa.test/api/pay');
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual(PAYLOAD);
  });

  it('normalises a trailing slash in the base URL', async () => {
    const fetchMock = mockFetch({ status: 200, json: async () => ({ status: 'success', transactionId: 'tx-1' }) });
    await createHttpGateway('https://api.diyaa.test/') (PAYLOAD);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('https://api.diyaa.test/api/pay');
  });

  it('maps a declined payment with its reason', async () => {
    mockFetch({
      status: 200,
      json: async () => ({ status: 'failed', reason: 'Insufficient funds', transactionId: 'tx_0123456789' }),
    });

    await expect(gateway(PAYLOAD)).resolves.toEqual({
      status: 'failed',
      transactionId: 'tx_0123456789',
      reason: 'Insufficient funds',
    });
  });

  it('turns a 504 into a timeout error', async () => {
    mockFetch({ status: 504, json: async () => ({ status: 'timeout', message: 'too slow' }) });
    await expect(gateway(PAYLOAD)).rejects.toBeInstanceOf(GatewayTimeoutError);
  });

  it('maps 429 to a friendly rate-limit message', async () => {
    mockFetch({ status: 429, json: async () => ({}) });

    await expect(gateway(PAYLOAD)).rejects.toMatchObject({
      name: 'GatewayRequestError',
      userMessage: 'Too many attempts. Please wait a minute and try again.',
    });
  });

  it('maps unknown responses to a generic message', async () => {
    mockFetch({ status: 500, json: async () => ({}) });
    await expect(gateway(PAYLOAD)).rejects.toBeInstanceOf(GatewayRequestError);
  });

  it('propagates transport failures (network errors)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(gateway(PAYLOAD)).rejects.toBeInstanceOf(TypeError);
  });

  it('passes the abort signal through to fetch', async () => {
    const fetchMock = mockFetch({ status: 200, json: async () => ({ status: 'success', transactionId: 'tx-1' }) });
    const controller = new AbortController();

    await gateway(PAYLOAD, controller.signal);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.signal).toBe(controller.signal);
  });
});
