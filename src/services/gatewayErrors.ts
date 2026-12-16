/**
 * Errors shared by every gateway implementation (mock or HTTP).
 *
 * The UI only ever sees friendly, user-safe messages – never raw errors.
 */

/** The gateway did not answer in time. */
export class GatewayTimeoutError extends Error {
  constructor(message = 'The payment gateway did not respond in time') {
    super(message);
    this.name = 'GatewayTimeoutError';
  }
}

/** A request-level problem with a message that is safe to show to users. */
export class GatewayRequestError extends Error {
  readonly userMessage: string;

  constructor(userMessage: string) {
    super(userMessage);
    this.name = 'GatewayRequestError';
    this.userMessage = userMessage;
  }
}

/** Works for browser DOMException AbortErrors and node-style errors alike. */
export function isAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name?: unknown }).name === 'AbortError'
  );
}

/** True when an error means "timed out" rather than "declined". */
export function isTimeoutError(error: unknown): boolean {
  if (isAbortError(error)) return true;
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name?: unknown }).name === 'GatewayTimeoutError'
  );
}

/** Extracts a user-safe message from a gateway error. */
export function userMessageFor(error: unknown, fallback: string): string {
  if (error instanceof GatewayRequestError) return error.userMessage;
  return fallback;
}
