import validator from "@rjsf/validator-ajv8";
import type { RJSFSchema } from "@rjsf/utils";

export interface ValidationResult {
  valid: boolean;
  errors: { path: string; message: string }[];
}

/**
 * Validasi jawaban dinamis terhadap JSON Schema — satu sumber (ajv) dipakai
 * client (FormRenderer) dan server (submission API), sesuai kontrak modul forms/.
 */
export function validateAnswers(schema: RJSFSchema, data: unknown): ValidationResult {
  const result = validator.validateFormData(data, schema);
  const errors = result.errors.map((e) => ({
    path: e.property ?? "",
    message: e.message ?? "Tidak valid",
  }));
  return { valid: errors.length === 0, errors };
}
