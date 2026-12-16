import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { basePayment, createTestContext } from './helpers.js';

describe('GET /api/health', () => {
  it('reports the service as healthy', async () => {
    const { app } = createTestContext();
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', service: 'paylane-api' });
  });
});

describe('POST /api/pay – outcomes', () => {
  it('returns a successful payment after the 2s gateway delay', async () => {
    const { app, delays } = createTestContext({ randoms: [0.1] });
    const res = await request(app).post('/api/pay').send(basePayment());

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      status: 'success',
      transactionId: 'tx_0123456789',
      attempt: 1,
      amount: 1250.5,
      currency: 'INR',
      cardLast4: '4242',
    });
    expect(res.body.processedAt).toEqual(expect.any(String));
    expect(delays).toEqual([2000]);
  });

  it('returns a declined payment with a reason', async () => {
    const { app, delays } = createTestContext({ randoms: [0.7, 0] });
    const res = await request(app).post('/api/pay').send(basePayment());

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'failed', reason: 'Insufficient funds' });
    expect(delays).toEqual([2000]);
  });

  it('answers a timeout only after 8s with a 504', async () => {
    const { app, delays } = createTestContext({ randoms: [0.9] });
    const res = await request(app).post('/api/pay').send(basePayment());

    expect(res.status).toBe(504);
    expect(res.body).toMatchObject({ status: 'timeout', transactionId: 'tx_0123456789' });
    expect(delays).toEqual([8000]);
  });
});

describe('POST /api/pay – idempotency', () => {
  it('replays the stored answer for the same transaction and attempt', async () => {
    const { app, delays, logs } = createTestContext({ randoms: [0.1] });

    const first = await request(app).post('/api/pay').send(basePayment());
    const second = await request(app).post('/api/pay').send(basePayment());

    expect(second.status).toBe(first.status);
    expect(second.body).toEqual(first.body);
    expect(second.headers['idempotent-replay']).toBe('true');
    expect(first.headers['idempotent-replay']).toBeUndefined();
    // Only one gateway run and one log line.
    expect(delays).toEqual([2000]);
    expect(logs).toHaveLength(1);
  });

  it('rejects changing the details of an already-completed attempt', async () => {
    const { app } = createTestContext({ randoms: [0.1] });
    await request(app).post('/api/pay').send(basePayment());

    const res = await request(app).post('/api/pay').send(basePayment({ amount: 999 }));

    expect(res.status).toBe(409);
    expect(res.body.code).toBe('IDEMPOTENCY_CONFLICT');
  });

  it('allows a retry (new attempt) with the same transaction id', async () => {
    const { app, delays } = createTestContext({ randoms: [0.7, 0, 0.1] });
    await request(app).post('/api/pay').send(basePayment());

    const retry = await request(app).post('/api/pay').send(basePayment({ attempt: 2 }));

    expect(retry.status).toBe(200);
    expect(retry.body).toMatchObject({ status: 'success', attempt: 2 });
    expect(delays).toEqual([2000, 2000]);
  });

    it('rejects a retry that changes the card details', async () => {
    const { app } = createTestContext({ randoms: [0.1] });
    await request(app).post('/api/pay').send(basePayment());

    const res = await request(app)
      .post('/api/pay')
      .send(basePayment({ attempt: 2, cardNumber: '5555555555554444' }));

    expect(res.status).toBe(409);
    expect(res.body.code).toBe('TRANSACTION_CONFLICT');
  });
});

describe('POST /api/pay – validation', () => {
  it('rejects an invalid amount with field details', async () => {
    const { app } = createTestContext();
    const res = await request(app).post('/api/pay').send(basePayment({ amount: 0 }));

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(res.body.details.amount).toContain('Amount must be greater than 0');
  });

  it('rejects requests beyond the attempt limit', async () => {
    const { app } = createTestContext();
    const res = await request(app).post('/api/pay').send(basePayment({ attempt: 4 }));

    expect(res.status).toBe(400);
    expect(res.body.details.attempt.length).toBeGreaterThan(0);
  });

  it('rejects malformed JSON distinctly', async () => {
    const { app } = createTestContext();
    const res = await request(app)
      .post('/api/pay')
      .set('Content-Type', 'application/json')
      .send('{"transactionId":');

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_JSON');
  });
});

describe('POST /api/pay – transport concerns', () => {
  it('answers CORS for an allowed origin', async () => {
    const { app } = createTestContext({ randoms: [0.1] });
    const res = await request(app)
      .post('/api/pay')
      .set('Origin', 'http://localhost:5173')
      .send(basePayment());

    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  it('rejects an unknown origin', async () => {
    const { app } = createTestContext();
    const res = await request(app)
      .post('/api/pay')
      .set('Origin', 'https://evil.example')
      .send(basePayment());

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('ORIGIN_NOT_ALLOWED');
  });

  it('rate limits payment attempts', async () => {
    const { app } = createTestContext({
      randoms: [0.1, 0.1],
      config: { rateLimit: { max: 1 } },
    });

    const first = await request(app).post('/api/pay').send(basePayment());
    const second = await request(app).post('/api/pay').send(basePayment());

    expect(first.status).toBe(200);
    expect(second.status).toBe(429);
    expect(second.body.code).toBe('RATE_LIMITED');
    expect(second.headers['retry-after']).toBeDefined();
  });

  it('returns a structured 404 for unknown routes', async () => {
    const { app } = createTestContext();
    const res = await request(app).get('/api/nope');

    expect(res.status).toBe(404);
    expect(res.body.code).toBe('NOT_FOUND');
  });

  it('never logs full card numbers or CVVs', async () => {
    const { app, logs } = createTestContext({ randoms: [0.1] });
    await request(app).post('/api/pay').send(basePayment());

    const serialised = JSON.stringify(logs);
    expect(serialised).toContain('•••• 4242');
    expect(serialised).not.toContain('4242424242424242');
    expect(serialised).not.toContain('"cvv"');
  });
});
