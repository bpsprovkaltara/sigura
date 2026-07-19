import type { RJSFSchema, UiSchema } from "@rjsf/utils";

/** Palet tipe field builder ringan (F2) — 80% kebutuhan pendataan. Tipe lanjutan/logic F5. */
export const FIELD_TYPES = [
  "text",
  "textarea",
  "number",
  "select",
  "radio",
  "checkbox",
  "date",
  "foto",
  "email",
  "telepon",
  "multiselect",
  "wilayah",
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
  email: "Email",
  telepon: "Telepon",
  multiselect: "Pilihan (multi)",
  wilayah: "Wilayah (cascading)",
};

export interface VisibleWhen {
  field: string; // key field pengendali (harus select/radio/checkbox di atas field ini)
  equals: string | number | boolean;
}

/** Level daun cascading wilayah yang bisa dipilih admin — PROVINSI dikecualikan (trivial, cuma 1 baris di Kaltara). */
export const WILAYAH_LEAF_LEVELS = ["KABUPATEN", "KECAMATAN", "DESA", "SLS"] as const;
export type WilayahLeafLevel = (typeof WILAYAH_LEAF_LEVELS)[number];

/** Urutan lengkap level wilkerstat dari akar — dipakai AreaWidget buat rantai Select. */
export const AREA_CASCADE_LEVELS = ["PROVINSI", ...WILAYAH_LEAF_LEVELS] as const;
export type AreaLevelName = (typeof AREA_CASCADE_LEVELS)[number] | "SUB_SLS";

export interface FieldConfig {
  key: string;
  type: FieldType;
  label: string;
  required?: boolean;
  options?: string[]; // untuk select/radio/multiselect
  visibleWhen?: VisibleWhen; // tampilkan field ini hanya jika field pengendali === equals
  areaLevel?: WilayahLeafLevel; // untuk type "wilayah" — level daun cascading select
}

/** Builder ringan → JSON Schema + UiSchema (kontrak modul forms/, dipakai admin builder & FormRenderer). */
export function fieldConfigsToSchema(fields: FieldConfig[]): { schema: RJSFSchema; uiSchema: UiSchema } {
  const properties: Record<string, RJSFSchema> = {};
  const uiSchema: UiSchema = {};
  const required: string[] = [];
  const allOf: RJSFSchema[] = [];

  for (const f of fields) {
    if (f.required) {
      if (f.visibleWhen) {
        // wajib bersyarat → bukan schema.required top-level (field bisa disembunyikan),
        // tapi allOf/if/then. `required: [field]` di dalam `if` wajib ada — tanpa itu
        // `if` bernilai true saat field pengendali kosong.
        allOf.push({
          if: {
            properties: { [f.visibleWhen.field]: { const: f.visibleWhen.equals } },
            required: [f.visibleWhen.field],
          },
          then: { required: [f.key] },
        });
      } else {
        required.push(f.key);
      }
    }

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
      case "email":
        properties[f.key] = { type: "string", title: f.label, format: "email" };
        break;
      case "telepon":
        // Nomor telepon ID/internasional longgar: digit, +, (), -, ., spasi, 7-20 karakter.
        properties[f.key] = { type: "string", title: f.label, pattern: "^[0-9+()\\-. ]{7,20}$" };
        break;
      case "multiselect":
        properties[f.key] = {
          type: "array",
          title: f.label,
          items: { type: "string", enum: f.options ?? [] },
          uniqueItems: true,
        };
        uiSchema[f.key] = { "ui:widget": "CheckboxesWidget" };
        break;
      case "wilayah":
        // Nilai tersimpan = kode wilayah daun (string), bukan objek — String(value) di
        // export/review tetap benar. areaLevel menentukan sampai level mana rantai Select turun.
        properties[f.key] = { type: "string", title: f.label };
        uiSchema[f.key] = { "ui:widget": "AreaWidget", "ui:options": { areaLevel: f.areaLevel ?? "SLS" } };
        break;
    }

    // kondisi ikut ke uiSchema (bukan schema) supaya tersimpan & sampai ke semua
    // renderer tanpa plumbing prop baru — rjsf mengabaikan key ui:options yang tak dikenal.
    // Merge (bukan timpa) ui:options — tipe seperti "wilayah" sudah menaruh areaLevel di sana.
    if (f.visibleWhen) {
      const existingOptions = (uiSchema[f.key] as { "ui:options"?: object } | undefined)?.["ui:options"];
      uiSchema[f.key] = {
        ...(uiSchema[f.key] as object | undefined),
        "ui:options": { ...existingOptions, visibleWhen: f.visibleWhen },
      };
    }
  }

  const schema: RJSFSchema = { type: "object", properties, required, additionalProperties: false };
  if (allOf.length > 0) schema.allOf = allOf;

  // Postgres jsonb TIDAK menyimpan urutan key objek (diurutkan panjang lalu bytewise), jadi
  // urutan schema.properties hilang saat FormVersion disimpan. Array jsonb mempertahankan
  // urutan — tanpa ui:order, susunan field yang diatur admin (termasuk drag-drop) sia-sia.
  uiSchema["ui:order"] = fields.map((f) => f.key);

  return { schema, uiSchema };
}

/**
 * Kebalikan fieldConfigsToSchema — fallback decoder untuk FormVersion pra-F5 yang belum
 * punya builderConfig tersimpan. LOSSY (menebak tipe dari ui:widget/prop.type, tidak tahu
 * visibleWhen dkk.) — jangan diperluas lagi, cukup untuk regresi form lama.
 */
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
