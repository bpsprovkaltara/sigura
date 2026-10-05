import type { ErrorCode } from "./error-code";

export type Result<T, E = ErrorCode> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

export function err<E = ErrorCode>(error: E): Result<never, E> {
  return { ok: false, error };
}
