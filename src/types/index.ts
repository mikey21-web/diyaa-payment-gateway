/**
 * Shared domain types for the payment flow.
 *
 * Keeping these in one module means the form, the mock gateway, the store and
 * the UI all speak the same vocabulary (PaymentPayload, Transaction, ...).
 */

/** Supported card networks. `unknown` covers anything we cannot recognise yet. */
export type CardType = 'visa' | 'mastercard' | 'amex' | 'unknown';

/** Lifecycle of a single payment transaction. */
export type PaymentStatus = 'idle' | 'processing' | 'success' | 'failed' | 'timeout';

/** Statuses that end an attempt (everything except idle / processing). */
export type TerminalPaymentStatus = Extract<PaymentStatus, 'success' | 'failed' | 'timeout'>;

/**
 * Why a payment ended badly:
 * - `declined` – the gateway answered with a failure (e.g. insufficient funds)
 * - `timeout`  – no answer before the client-side 6 second deadline
 * - `network`  – the request itself could not be completed
 */
export type FailureKind = 'declined' | 'timeout' | 'network';

/** Status recorded for one attempt inside a transaction's attempt log. */
export type AttemptStatus = TerminalPaymentStatus | 'network-error';

export type Currency = 'INR' | 'USD';

/** Per-network rules used by formatting and validation. */
export interface CardConfig {
  label: string;
  /** Digits the network uses (16 for Visa/Mastercard, 15 for Amex). */
  maxDigits: number;
  /** CVV length (4 for Amex, 3 otherwise). */
  cvvLength: number;
}

/** Raw values owned by the payment form (card number is digits only). */
export interface PaymentFormValues {
  cardholderName: string;
  cardNumber: string;
  expiry: string;
  cvv: string;
  amount: string;
  currency: Currency;
}

/** Fields that can carry a validation error. */
export type ValidatedField = 'cardholderName' | 'cardNumber' | 'expiry' | 'cvv' | 'amount';

export type FormErrors = Partial<Record<ValidatedField, string>>;
export type FormTouched = Partial<Record<ValidatedField, boolean>>;

/**
 * What is sent to the gateway. `transactionId` is created once on the
 * frontend and reused for every retry so the gateway can treat retries as
 * idempotent operations of the same payment.
 */
export interface PaymentPayload {
  transactionId: string;
  attempt: number;
  amount: number;
  currency: Currency;
  cardholderName: string;
  cardNumber: string;
  expiry: string;
  cvv: string;
}

/** A gateway answer for a payment that was actually processed. */
export interface GatewayOutcome {
  status: 'success' | 'failed';
  transactionId: string;
  /** Present when status is `failed`. */
  reason?: string;
}

/** One line in a transaction's attempt log. */
export interface AttemptRecord {
  attempt: number;
  status: AttemptStatus;
  reason?: string;
  /** ISO timestamp of when the attempt settled. */
  timestamp: string;
}

/**
 * A transaction as shown in history. Only non-sensitive fields are stored:
 * the card number is reduced to its last four digits and the CVV is never
 * persisted.
 */
export interface Transaction {
  id: string;
  amount: number;
  currency: Currency;
  status: TerminalPaymentStatus;
  failureKind?: FailureKind;
  failureReason?: string;
  /** ISO timestamp of the latest attempt. */
  timestamp: string;
  cardLast4: string;
  cardType: CardType;
  cardholderName: string;
  attempts: AttemptRecord[];
}

/** The outcome of a settled attempt, fed into the store. */
export interface PaymentSettlement {
  transactionId: string;
  status: TerminalPaymentStatus;
  failureKind: FailureKind | null;
  failureReason: string | null;
  amount: number;
  currency: Currency;
  cardLast4: string;
  cardType: CardType;
  cardholderName: string;
}
