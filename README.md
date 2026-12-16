# Paylane – Payment Gateway Checkout

A payment-gateway checkout built for the React.js Intern assignment: a polished
React + TypeScript frontend with a full payment lifecycle, plus an optional
Node.js/Express backend that implements the same simulated gateway as a real API.

No third-party payment SDK is used – the gateway is simulated, in the browser
and on the server.

| Part     | Stack                                                | Location   |
| -------- | ---------------------------------------------------- | ---------- |
| Frontend | React 19, TypeScript, Zustand, Motion (CSS glass UI)  | `src/`     |
| Backend  | Node.js, Express 5, TypeScript, Zod                   | `server/`  |

> **Links** – add the deployed frontend URL, the deployed API URL and the public
> GitHub repository here before submitting.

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

**Live card preview**

- The card mirrors the form (number, holder, expiry) with placeholder bullets.
- It tilts toward the pointer with a spring and a specular glare that follows it,
  and shows an authorising sweep while a payment is in flight.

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

**Polish**

- No double submissions: button disabled while processing *and* a guard in the
  payment hook.
- Slow-network hint appears if the gateway takes more than 3 s.
- Motion throughout (state transitions, card tilt, result icons drawing in,
  history expansion), disabled for `prefers-reduced-motion`.
- Responsive at 375 px and 1280 px; all inputs have visible labels, errors are
  linked with `aria-describedby` + `aria-invalid`, and focus moves to the result
  heading after every state transition.

**Backend (optional, `server/`)**

- `POST /api/pay` with the same 60 / 25 / 15 outcome split and 2 s / 8 s timings.
- Server-side validation (Zod, Luhn, expiry, CVV), masked logs, no card storage.
- Idempotent on `transactionId + attempt`: replayed attempts return the stored
  answer (`Idempotent-Replay: true`), and changing card details mid-transaction
  returns 409.
- CORS allow-list, Helmet headers, rate limiting, structured errors, graceful
  shutdown, Dockerfile and Render blueprint. Full docs in
  [`server/README.md`](server/README.md).

---

## Getting started

### Frontend

```bash
npm install
npm run dev        # http://localhost:5173
```

Other scripts:

```bash
npm run build      # type-check + production build
npm test           # Vitest suite (51 tests)
npm run lint       # oxlint
npm run preview    # serve the production build
```

### Backend

```bash
cd server
npm install
npm run dev        # http://localhost:4000
```

See [`server/.env.example`](server/.env.example) for configuration. The backend
is an independent implementation of the gateway – the frontend ships with the
in-browser simulation, and any frontend can consume the API using the contract
in [`server/README.md`](server/README.md).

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
│   ├── components/        # PaymentForm, CardInput, CardPreview, StatusScreen,
│   │                      # TransactionHistory, TransactionDetails, FormField…
│   ├── hooks/             # usePaymentForm (validation/formatting), usePayment (lifecycle)
│   ├── services/          # mockGateway.ts – simulated PSP with AbortSignal support
│   ├── store/             # Zustand store (lifecycle + persisted history)
│   ├── types/             # PaymentPayload, Transaction, PaymentStatus, CardType…
│   ├── utils/             # card, expiry, amount, validation, ids, motion, formatting
│   └── test/              # Vitest setup
└── server/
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

- **Frontend:** Vercel or Netlify – build `npm run build`, output `dist`.
- **Backend:** Render (blueprint in `server/render.yaml`) or any Docker host –
  set `CLIENT_ORIGIN` to the deployed frontend origin and `TRUST_PROXY=true`.

Both deployments and the public GitHub repository require the owner's accounts;
the code is ready for them.
