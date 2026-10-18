import { AppError } from "@/core/errors/app-error";
import type { ErrorCode } from "@/shared-kernel/error-code";

const STATUS_BY_CODE: Record<ErrorCode, number> = {
  VALIDATION: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  GONE: 410,
  CONFLICT: 409,
  PAYLOAD_TOO_LARGE: 413,
  INTERNAL: 500,
};

const INTERNAL_MESSAGE = "Terjadi kesalahan internal";

export function toErrorResponse(error: unknown): Response {
  if (!(error instanceof AppError)) {
    return Response.json({ error: "INTERNAL", message: INTERNAL_MESSAGE }, { status: 500 });
  }

  const status = STATUS_BY_CODE[error.code];
  const message = status === 500 ? INTERNAL_MESSAGE : error.message;

  return Response.json({ error: error.code, message }, { status });
}
