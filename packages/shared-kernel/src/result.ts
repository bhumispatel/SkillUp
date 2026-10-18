/**
 * Result type for expected business failures. Domain and application code return a Result
 * instead of throwing, so callers are forced by the type system to handle the failure path.
 * Exceptions are reserved for programmer errors and infrastructure faults.
 */
export type Result<T, E = DomainError> = Ok<T> | Err<E>;

export interface Ok<T> {
  readonly ok: true;
  readonly value: T;
}

export interface Err<E> {
  readonly ok: false;
  readonly error: E;
}

export const ok = <T>(value: T): Ok<T> => ({ ok: true, value });
export const err = <E>(error: E): Err<E> => ({ ok: false, error });

/** A business rule violation, identified by a stable machine-readable code. */
export interface DomainError {
  readonly code: string;
  readonly message: string;
}

export const domainError = (code: string, message: string): DomainError => ({ code, message });

/** Unwraps a Result, throwing if it failed. Use only where failure is impossible (tests, rehydration). */
export function unwrap<T, E>(result: Result<T, E>): T {
  if (!result.ok) {
    throw new Error(`Unexpected failure: ${JSON.stringify(result.error)}`);
  }
  return result.value;
}
