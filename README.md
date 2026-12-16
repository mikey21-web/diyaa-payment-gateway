# diyaa – Payment Gateway Checkout

A payment-gateway checkout built for the React.js Intern assignment: a polished
React + TypeScript frontend with a full payment lifecycle, plus a Node.js/Express
backend that implements the same simulated gateway as a real API.

No third-party payment SDK is used – the gateway is simulated, in the browser
and on the server.

**Live links**

- **Checkout:** https://diyaa-checkout.vercel.app
- **API:** https://diyaa-api.vercel.app/api/health
- **Repository:** https://github.com/mikey21-web/diyaa-payment-gateway

| Part     | Stack                                                     | Location  |
| -------- | --------------------------------------------------------- | --------- |
| Frontend | React 19, TypeScript, Zustand, Motion                      | `src/`    |
| Backend  | Node.js, Express 5, TypeScript, Zod                        | `server/` |

The glass visual language is adapted from the provided “glassy payment checkout”
design (platinum card, chamfered glass panels, gold reflections), rebuilt in this
project's own component architecture and rebranded as **diyaa**.

---

## Features

**Payment form**

- Cardholder name, card number, expiry, CVV, amount and currency (INR / USD).
- Real-time per-field validation: errors appear after a field is blurred and
  then update on every keystroke – never all at once on submit.
- Submit stays disabled until the whole form is valid.
- Card number auto-groups in fours while typing; Visa / Mastercard / Amex are
  detected from the prefix and shown as a badge.
- Expiry rejects past months (a card is valid through the end of its month);
  CVV requires 4 digits for Amex, 3 otherwise.
- Luhn checksum on the card number, plus a “Fill test card” shortcut for demos.

**Live 3D card preview**

- Platinum glass card that mirrors the form (number, holder, expiry) with
  placeholder bullets.
- Flips to its CVV side when the CVV field is focused (or with the flip button),
  with the chamfered geometry of the original design.

**Payment lifecycle**

- `Idle → Processing → Success | Failed | Timeout`, held in the Zustand store.
- Processing lasts ~2 s (the simulated gateway latency).
- A 6 s `AbortController` deadline cancels slow requests and lands on Timeout.
- Network errors are surfaced separately from issuer declines, each with
  friendly copy (raw errors never reach the UI).
- Retry on failure/timeout, capped at 3 attempts per transaction with an
  “Attempt 2 of 3” indicator and attempt meter. After the third failure retry is
  disabled and a final message is shown.
- Every retry reuses the same `crypto.randomUUID()` transaction id, so history
  has exactly one entry per transaction with a per-attempt log inside.

**Transaction history**

- Shows id, amount, status and timestamp for each transaction.
- Persisted in `localStorage` (Zustand `persist`) across refreshes.
- Click any row to expand details: full transaction id (with copy), masked
  card, cardholder, reason and the attempt log.
- Only non-sensitive fields are stored – last four digits, never the PAN/CVV.

**Frontend ↔ backend**

- In production the checkout calls the deployed API (`VITE_API_BASE_URL`);
  without it, the in-browser mock gateway is used. Both implementations share
  the same contract and accept an `AbortSignal`, so timeout handling is identical.
- The API adds server-side validation, rate limiting and true idempotency
  records on top of the same 60 / 25 / 15 outcome simulation. Full docs:
  [`server/README.md`](server/README.md).

**Polish**

- No double submissions: button disabled while processing *and* a guard in the
  payment hook.
- Slow-network hint appears if the gateway takes more than 3 s.
- Motion throughout (state transitions, card flip, result icons drawing in,
  history expansion), disabled for `prefers-reduced-motion`.
- Responsive at 375 px and 1280 px; all inputs have visible labels, errors are
  linked with `aria-describedby` + `aria-invalid`, and focus moves to the result
  heading after every state transition.

---

## Getting started

### Frontend

```bash
npm install
npm run dev        # http://localhost:5173
```

To talk to a local API instead of the mock gateway:

```bash
# .env.local
VITE_API_BASE_URL=http://localhost:4000
```

Other scripts:

```bash
npm run build      # type-check + production build
npm test           # Vitest suite (101 tests)
npm run lint       # oxlint
npm run preview    # serve the production build
```

### Backend

```bash
cd server
npm install
npm run dev        # http://localhost:4000
```

See [`server/.env.example`](server/.env.example) for configuration.

### Test cards

Any future expiry and any 3-digit CVV (4 for Amex):

| Network    | Number              |
| ---------- | ------------------- |
| Visa       | 4242 4242 4242 4242 |
| Mastercard | 5555 5555 5555 4444 |
| Amex       | 3782 822463 10005   |

---

## Project structure

```
payment-gateway/
├── src/
│   ├── components/        # PaymentForm, CardInput, CardPreview, CornerChips,
│   │                      # StatusScreen, TransactionHistory, TransactionDetails…
│   ├── hooks/             # usePaymentForm (validation/formatting), usePayment (lifecycle)
│   ├── services/          # mockGateway, httpGateway, paymentGateway (mode switch)
│   ├── store/             # Zustand store (lifecycle + persisted history)
│   ├── types/             # PaymentPayload, Transaction, PaymentStatus, CardType…
│   ├── utils/             # card, expiry, amount, validation, ids, motion, formatting
│   └── test/              # Vitest setup
└── server/
    ├── api/               # Vercel serverless entry
    ├── src/
    │   ├── routes/        # health, payments
    │   ├── services/      # gateway simulation (randomness + timings)
    │   ├── middleware/    # error handler, rate limiter
    │   └── utils/         # card, expiry, validation, TTL map, errors
    └── tests/             # API, gateway, validation, TTL store (42 tests)
```

---

## Decisions & assumptions

- **Zustand instead of Redux Toolkit.** The shared state is a small state
  machine plus one list. Zustand removes the provider/slices/action boilerplate,
  and its `persist` middleware gives the localStorage-backed history in a few
  lines. Redux Toolkit would be the better call if the app grew many features
  and teams.
- **TypeScript everywhere**, with explicit `PaymentPayload`, `Transaction`,
  `PaymentStatus`, `CardType` and `GatewayOutcome` types (no `any`).
- **The provided frontend was a visual shell** (hardcoded amount, no validation,
  no failure/retry/timeout, no history). Its glass design was integrated into
  the working checkout rather than replacing the required functionality.
- **Validation is derived, not stored** – the form always validates the current
  values; “touched” only decides when an error becomes visible.
- **Card numbers are Luhn-checked** in addition to length checks, on both the
  client and the server.
- **Expiry is valid through the end of the month** printed on the card.
- **Timeout semantics:** a timeout is an *unknown* result, not a decline. The
  UI says the gateway did not answer, and retries are allowed – with the same
  transaction id so nothing is duplicated in history.
- **Idempotency key** on the backend is `transactionId + attempt`: a replayed
  attempt returns the cached result, while a genuine retry (new attempt) is
  re-evaluated but must keep the same card and amount.
- **No sensitive persistence:** history keeps last four digits only; CVV and
  full card numbers are never written to localStorage, logs or the store.
- **Motion** is treated as feedback, not decoration: only state changes and the
  card's physical response animate; reduced-motion users get fades instead.
- The demo is a simulation – no real payment network, 3-D Secure or money.

## Deployment

Both halves are deployed on Vercel (account `udaya-kirantumma-1286`):

| Project         | URL                                | Source |
| --------------- | ---------------------------------- | ------ |
| `diyaa-checkout`| https://diyaa-checkout.vercel.app   | `./`   |
| `diyaa-api`     | https://diyaa-api.vercel.app        | `./server` |

- Frontend: `vercel deploy --prod` from the repo root (env:
  `VITE_API_BASE_URL=https://diyaa-api.vercel.app`).
- Backend: `vercel deploy --prod` from `server/` (env: `CLIENT_ORIGIN`,
  `TRUST_PROXY=true`). The serverless entry is `server/api/index.ts`.

## Known limitations

- History lives in the browser's localStorage – clearing site data clears it.
- The API keeps idempotency records in memory per serverless instance
  (documented in `server/README.md`); Redis would be the production answer.
- This is a simulation: no card network, no 3-D Secure, no real charges.
