import validator from "@rjsf/validator-ajv8";
import type { RJSFSchema, UiSchema } from "@rjsf/utils";

export interface ValidationResult {
  valid: boolean;
  errors: { path: string; message: string }[];
  data?: Record<string, unknown>;
}

/**
 * Validasi jawaban dinamis terhadap JSON Schema — satu sumber (ajv) dipakai
 * client (FormRenderer) dan server (submission API), sesuai kontrak modul forms/.
 */
export function validateAnswers(schema: RJSFSchema, data: unknown, uiSchema?: UiSchema): ValidationResult {
  const strictSchema: RJSFSchema = { ...schema, additionalProperties: false };
  const result = validator.validateFormData(data, strictSchema);
  const errors = result.errors.map((e) => ({
    path: e.property ?? "",
    message: e.message ?? "Tidak valid",
  }));

  if (data && typeof data === "object" && !Array.isArray(data)) {
    const answers = data as Record<string, unknown>;
    for (const key of Object.keys(answers)) {
      if (key.startsWith("_") && !errors.some((error) => error.path === key)) {
        errors.push({ path: key, message: "Key metadata internal tidak boleh dikirim klien" });
      }
    }

    for (const [key, fieldUi] of Object.entries(uiSchema ?? {})) {
      if (key.startsWith("ui:") || !(key in answers)) continue;
      const visibleWhen = (fieldUi as { "ui:options"?: { visibleWhen?: { field: string; equals: unknown } } })
        ?.['ui:options']?.visibleWhen;
      if (visibleWhen && answers[visibleWhen.field] !== visibleWhen.equals) {
        errors.push({ path: key, message: "Field tidak aktif untuk jawaban pemicu saat ini" });
      }
    }

    if (errors.length === 0) {
      return { valid: true, errors: [], data: structuredClone(answers) };
    }
  }

  return { valid: false, errors };
}
