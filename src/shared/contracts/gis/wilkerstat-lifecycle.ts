import { AppError } from "@/core/errors/app-error";

const CODE_MESSAGE = 'code harus berformat "TAHUN.SEMESTER", mis. "2025.2"';

function asObject(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new AppError("VALIDATION", "Body JSON tidak valid");
  }
  return body as Record<string, unknown>;
}

/** Nest `CreateVersionDto`: `@IsString()` + `@Matches(/^\d{4}[._][12]$/)`, tanpa trim. */
export function parseCreateVersionBody(body: unknown): string {
  const rec = asObject(body);
  if (typeof rec.code !== "string" || !/^\d{4}[._][12]$/.test(rec.code)) {
    throw new AppError("VALIDATION", CODE_MESSAGE);
  }
  return rec.code;
}
