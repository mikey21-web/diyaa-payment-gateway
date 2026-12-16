# diyaa API

The simulated payment-gateway backend for the diyaa checkout.

**Live API:** https://diyaa-api.vercel.app/api/health

It exposes one payment endpoint that behaves like a (very small) PSP:
randomised outcomes with realistic timings, strict validation, idempotent
retries and structured errors. No card data is stored and no money moves.

- **Stack:** Node.js, Express 5, TypeScript, Zod
- **Tests:** Vitest + Supertest (42 tests)
- **Runtime state:** in-memory (idempotency records, 30 min TTL)

---

## Quick start

```bash
cd server
npm install
cp .env.example .env   # optional – defaults match the frontend dev server
npm run dev           # http://localhost:4000
```

Health check: `curl http://localhost:4000/api/health`

## Scripts

| Script              | What it does                          |
| ------------------- | ------------------------------------- |
| `npm run dev`       | Start with hot reload (`tsx watch`)    |
| `npm run build`     | Type-check and compile to `dist/`      |
| `npm start`         | Run the compiled build                |
| `npm run typecheck` | `tsc --noEmit`                         |
| `npm test`          | Run the test suite once               |
| `npm run test:watch`| Run the test suite in watch mode       |

---

## API

### `GET /api/health`

```json
{
  "status": "ok",
  "service": "diyaa-api",
  "uptimeSeconds": 12,
  "timestamp": "2026-12-16T19:57:18.000Z"
}
```

### `POST /api/pay`

Processes one attempt of a payment.

```jsonc
{
  "transactionId": "4f146858-1c9e-4f7e-8f8e-1d2a3b4c5d6e", // idempotency id, created on the frontend
  "attempt": 1,            // 1..MAX_ATTEMPTS, defaults to 1
  "amount": 1250.5,        // > 0, max 1,000,000, max 2 decimals
  "currency": "INR",       // INR | USD
  "cardholderName": "Ada Lovelace",
  "cardNumber": "4242424242424242",
  "expiry": "12/30",       // MM/YY, must not be in the past
  "cvv": "123"            // 3 digits, 4 for Amex
}
```

Supported networks: **Visa**, **Mastercard**, **Amex** (detected from the
number, Luhn-checked server-side). Card spaces/dashes are normalised.

All answers include `transactionId`, `attempt`, `amount`, `currency`,
`cardLast4` and `processedAt`.

| Scenario        | HTTP | Body `status` | Notes                                              |
| --------------- | ---- | ------------- | -------------------------------------------------- |
| Approved        | 200  | `success`     | after ~2s                                          |
| Declined        | 200  | `failed`      | after ~2s, includes `reason` (e.g. "Insufficient funds") |
| Timeout         | 504  | `timeout`     | after 8s – the frontend aborts at 6s and never sees it |
| Validation      | 400  | `error`       | `code: VALIDATION_ERROR`, `details: { field: [msgs] }` |
| Invalid JSON    | 400  | `error`       | `code: INVALID_JSON`                               |
| Replayed attempt| *    | *cached*      | header `Idempotent-Replay: true`                    |
| Changed details | 409  | `error`       | `IDEMPOTENCY_CONFLICT` / `TRANSACTION_CONFLICT`     |
| Rate limited    | 429  | `error`       | `code: RATE_LIMITED`, `Retry-After` header          |

Example decline:

```json
{
  "status": "failed",
  "reason": "Insufficient funds",
  "transactionId": "4f146858-1c9e-4f7e-8f8e-1d2a3b4c5d6e",
  "attempt": 1,
  "amount": 1250.5,
  "currency": "INR",
  "cardLast4": "4242",
  "processedAt": "2026-12-16T19:57:20.000Z"
}
```

Errors always share one shape:

```json
{ "status": "error", "code": "VALIDATION_ERROR", "message": "…", "details": { "amount": ["…"] } }
```

---

## Simulated gateway

`src/services/gateway.ts` picks an outcome with `Math.random()`:

- **60%** success
- **25%** failure (random reason from a fixed list)
- **15%** timeout

Normal outcomes answer after **2 s**; timeouts after **8 s**
(`GATEWAY_NORMAL_DELAY_MS` / `GATEWAY_TIMEOUT_DELAY_MS`). The route sleeps
with an `AbortSignal` that is aborted when the client disconnects, so an
abandoned request (the frontend cancels at 6 s) stops its timer instead of
holding the process open.

## Idempotency & retries

- The frontend generates one `transactionId` per payment and reuses it for
  every retry (only `attempt` changes).
- The server keys idempotency on **`transactionId + attempt`**:
  - replay of the same attempt returns the stored answer instantly
    (`Idempotent-Replay: true`) and never re-rolls the outcome;
  - a retry with a new attempt re-rolls, but must carry the **same card
    and amount** – changing them mid-transaction returns `409`;
  - attempts above `MAX_ATTEMPTS` are rejected with `400`.
- Records expire after 30 minutes and the map is capped at 2 000 entries.

This is what keeps the frontend's history free of duplicate transactions:
one transaction id, one history entry, an attempt log inside it.

## Security & data handling

- Server-side validation of everything (zod + Luhn + expiry + CVV length).
- No card number, expiry or CVV is stored. Idempotency stores a SHA-256
  fingerprint only; logs contain `•••• 4242`.
- `helmet` headers, explicit CORS allow-list, 16 kb JSON body limit,
  per-IP rate limiting on `/api/pay`, structured 404 / error handlers.
- Errors returned to clients are friendly; unexpected errors are logged
  server-side only.

## Configuration

See `.env.example`. `CLIENT_ORIGIN` is a comma-separated allow-list (or `*`);
set `TRUST_PROXY=true` when deployed behind a proxy so rate limiting sees
real client IPs.

## Tests

```bash
npm test
```

The suite runs the **real Express app** through Supertest with an injected
runtime (scripted randomness, instant sleeps), so it is deterministic and
fast: outcome distribution, 2 s/8 s delays, idempotent replay, conflicts,
attempt caps, validation, CORS, rate limiting, JSON errors and log masking.

## Deployment

**Vercel (current deployment):** the API runs as a single serverless function
via `api/index.ts` + `vercel.json` at https://diyaa-api.vercel.app.

```bash
vercel deploy --prod   # from server/
```

Set `CLIENT_ORIGIN` to the frontend origin and `TRUST_PROXY=true` in the
project's environment variables.

The included `Dockerfile` builds a production image for any container host:

```bash
docker build -t diyaa-api .
docker run -p 4000:4000 -e CLIENT_ORIGIN=https://your-frontend.example diyaa-api
```

`render.yaml` is a Render blueprint (service root: `server/`). Set
`CLIENT_ORIGIN` to the deployed frontend URL and `TRUST_PROXY=true`.
Any container host (Render, Fly.io, Railway, Cloud Run) works the same way.

## Limitations

- Idempotency and rate-limit state are in-memory: restarting the service
  forgets them, and multiple instances do not share them. Redis would be
  the production answer.
- This is a simulation – there is no card network, no 3-D Secure and no
  persistence of transactions.
