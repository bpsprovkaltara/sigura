import type { RJSFSchema, UiSchema } from "@rjsf/utils";

/** Palet tipe field builder ringan (F2) — 80% kebutuhan pendataan. Tipe lanjutan/logic menyusul di F5. */
export const FIELD_TYPES = [
  "text",
  "textarea",
  "number",
  "select",
  "radio",
  "checkbox",
  "date",
  "foto",
] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

export const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  text: "Teks singkat",
  textarea: "Teks panjang",
  number: "Angka",
  select: "Pilihan (dropdown)",
  radio: "Pilihan (radio)",
  checkbox: "Ya/Tidak",
  date: "Tanggal",
  foto: "Foto",
};

export interface FieldConfig {
  key: string;
  type: FieldType;
  label: string;
  required?: boolean;
  options?: string[]; // untuk select/radio
}

/** Builder ringan → JSON Schema + UiSchema (kontrak modul forms/, dipakai admin builder & FormRenderer). */
export function fieldConfigsToSchema(fields: FieldConfig[]): { schema: RJSFSchema; uiSchema: UiSchema } {
  const properties: Record<string, RJSFSchema> = {};
  const uiSchema: UiSchema = {};
  const required: string[] = [];

  for (const f of fields) {
    if (f.required) required.push(f.key);

    switch (f.type) {
      case "text":
        properties[f.key] = { type: "string", title: f.label };
        break;
      case "textarea":
        properties[f.key] = { type: "string", title: f.label };
        uiSchema[f.key] = { "ui:widget": "TextareaWidget" };
        break;
      case "number":
        properties[f.key] = { type: "number", title: f.label };
        break;
      case "select":
        properties[f.key] = { type: "string", title: f.label, enum: f.options ?? [] };
        uiSchema[f.key] = { "ui:widget": "SelectWidget" };
        break;
      case "radio":
        properties[f.key] = { type: "string", title: f.label, enum: f.options ?? [] };
        uiSchema[f.key] = { "ui:widget": "RadioWidget" };
        break;
      case "checkbox":
        properties[f.key] = { type: "boolean", title: f.label };
        uiSchema[f.key] = { "ui:widget": "CheckboxWidget" };
        break;
      case "date":
        properties[f.key] = { type: "string", title: f.label, format: "date" };
        break;
      case "foto":
        properties[f.key] = { type: "string", title: f.label, format: "data-url" };
        uiSchema[f.key] = { "ui:widget": "PhotoWidget" };
        break;
    }
  }

  return {
    schema: { type: "object", properties, required },
    uiSchema,
  };
}

/** Kebalikan fieldConfigsToSchema — dipakai builder saat load FormVersion existing buat diedit (draft baru). */
export function schemaToFieldConfigs(schema: RJSFSchema, uiSchema?: UiSchema): FieldConfig[] {
  const properties = (schema.properties ?? {}) as Record<string, RJSFSchema>;
  const requiredKeys = new Set((schema.required as string[] | undefined) ?? []);

  return Object.entries(properties).map(([key, prop]) => {
    const widget = (uiSchema?.[key] as { "ui:widget"?: string } | undefined)?.["ui:widget"];
    let type: FieldType = "text";
    if (widget === "TextareaWidget") type = "textarea";
    else if (widget === "SelectWidget") type = "select";
    else if (widget === "RadioWidget") type = "radio";
    else if (widget === "CheckboxWidget") type = "checkbox";
    else if (widget === "PhotoWidget") type = "foto";
    else if (prop.type === "number" || prop.type === "integer") type = "number";
    else if (prop.format === "date") type = "date";

    return {
      key,
      type,
      label: (prop.title as string) ?? key,
      required: requiredKeys.has(key),
      options: (prop.enum as string[] | undefined) ?? undefined,
    };
  });
}
