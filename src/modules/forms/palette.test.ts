import { describe, expect, test } from "bun:test";
import { fieldConfigsToSchema, type FieldConfig } from "./palette";
import { validateAnswers } from "./validate";
import { publishFormVersionSchema } from "./schema";

// F5-B — field wajib berkondisi harus keluar dari schema.required top-level (kalau tidak,
// rjsf/ajv akan menuntutnya terisi walau field itu disembunyikan) dan pindah ke allOf/if/then.
describe("fieldConfigsToSchema — conditional required", () => {
  const fields: FieldConfig[] = [
    { key: "status", type: "radio", label: "Status", options: ["aktif", "tutup"], required: true },
    {
      key: "alasan_tutup",
      type: "text",
      label: "Alasan Tutup",
      required: true,
      visibleWhen: { field: "status", equals: "tutup" },
    },
  ];
  const { schema } = fieldConfigsToSchema(fields);

  test("field wajib tanpa kondisi tetap di schema.required", () => {
    expect(schema.required).toEqual(["status"]);
  });

  test("field wajib berkondisi tidak di schema.required, muncul di allOf", () => {
    expect(schema.required).not.toContain("alasan_tutup");
    expect(schema.allOf).toEqual([
      {
        if: { properties: { status: { const: "tutup" } }, required: ["status"] },
        then: { required: ["alasan_tutup"] },
      },
    ]);
  });

  test("validasi gagal saat pemicu = nilai kondisi tapi field kondisional kosong", () => {
    const result = validateAnswers(schema, { status: "tutup" });
    expect(result.valid).toBe(false);
  });

  test("validasi lolos saat pemicu = nilai lain meski field kondisional kosong", () => {
    const result = validateAnswers(schema, { status: "aktif" });
    expect(result.valid).toBe(true);
  });
});

// F5-D — tipe field baru: multiselect (array) & wilayah (cascading, value = kode string).
describe("fieldConfigsToSchema — tipe baru (D)", () => {
  test("multiselect → array + uniqueItems + items.enum, widget CheckboxesWidget", () => {
    const fields: FieldConfig[] = [
      { key: "fasilitas", type: "multiselect", label: "Fasilitas", options: ["listrik", "air", "internet"] },
    ];
    const { schema, uiSchema } = fieldConfigsToSchema(fields);

    expect(schema.properties?.fasilitas).toEqual({
      type: "array",
      title: "Fasilitas",
      items: { type: "string", enum: ["listrik", "air", "internet"] },
      uniqueItems: true,
    });
    expect((uiSchema.fasilitas as { "ui:widget"?: string })["ui:widget"]).toBe("CheckboxesWidget");
  });

  test("wilayah → string + widget AreaWidget + areaLevel di ui:options", () => {
    const fields: FieldConfig[] = [
      { key: "lokasi", type: "wilayah", label: "Lokasi", areaLevel: "DESA" },
    ];
    const { schema, uiSchema } = fieldConfigsToSchema(fields);

    expect(schema.properties?.lokasi).toEqual({ type: "string", title: "Lokasi" });
    expect(uiSchema.lokasi).toEqual({
      "ui:widget": "AreaWidget",
      "ui:options": { areaLevel: "DESA" },
    });
  });

  test("wilayah + visibleWhen → areaLevel tetap ada di ui:options (bukan tertimpa)", () => {
    const fields: FieldConfig[] = [
      { key: "status", type: "radio", label: "Status", options: ["aktif", "tutup"] },
      {
        key: "lokasi",
        type: "wilayah",
        label: "Lokasi",
        areaLevel: "SLS",
        visibleWhen: { field: "status", equals: "aktif" },
      },
    ];
    const { uiSchema } = fieldConfigsToSchema(fields);

    expect(uiSchema.lokasi).toEqual({
      "ui:widget": "AreaWidget",
      "ui:options": { areaLevel: "SLS", visibleWhen: { field: "status", equals: "aktif" } },
    });
  });
});

describe("F6 — strict answer contract", () => {
  const fields: FieldConfig[] = [
    { key: "status", type: "radio", label: "Status", options: ["aktif", "tutup"] },
    { key: "alasan", type: "text", label: "Alasan", visibleWhen: { field: "status", equals: "tutup" } },
  ];
  const generated = fieldConfigsToSchema(fields);

  test("schema baru menolak property tambahan", () => {
    expect(generated.schema.additionalProperties).toBe(false);
  });

  test("runtime overlay melindungi schema lama dan mengembalikan salinan tervalidasi", () => {
    const legacySchema = { ...generated.schema, additionalProperties: undefined };
    const answers = { status: "aktif" };
    const valid = validateAnswers(legacySchema, answers, generated.uiSchema);
    expect(valid).toEqual({ valid: true, errors: [], data: { status: "aktif" } });
    expect(valid.data).not.toBe(answers);

    expect(validateAnswers(legacySchema, { status: "aktif", asing: "x" }, generated.uiSchema).valid).toBe(false);
    expect(validateAnswers(legacySchema, { status: "aktif", _server: "x" }, generated.uiSchema).valid).toBe(false);
  });

  test("jawaban field conditional yang tidak aktif ditolak", () => {
    const inactive = validateAnswers(generated.schema, { status: "aktif", alasan: "diselipkan" }, generated.uiSchema);
    expect(inactive.valid).toBe(false);
    expect(inactive.errors.some((error) => error.path.includes("alasan"))).toBe(true);
    expect(validateAnswers(generated.schema, { status: "tutup", alasan: "valid" }, generated.uiSchema).valid).toBe(true);
  });
});

describe("F6 — publish conditional contract", () => {
  const formId = "cm12345678901234567890123";
  const parse = (fields: FieldConfig[]) => publishFormVersionSchema.safeParse({ formId, fields });

  test("source harus ada, lebih awal, dan diskrit", () => {
    expect(parse([{ key: "detail", type: "text", label: "Detail", visibleWhen: { field: "missing", equals: "x" } }]).success).toBe(false);
    expect(parse([
      { key: "detail", type: "text", label: "Detail", visibleWhen: { field: "kategori", equals: "x" } },
      { key: "kategori", type: "radio", label: "Status", options: ["x"] },
    ]).success).toBe(false);
    expect(parse([
      { key: "source", type: "text", label: "Source" },
      { key: "detail", type: "text", label: "Detail", visibleWhen: { field: "source", equals: "x" } },
    ]).success).toBe(false);
  });

  test("equals harus termasuk domain source", () => {
    expect(parse([
      { key: "kategori", type: "select", label: "Status", options: ["aktif"] },
      { key: "detail", type: "text", label: "Detail", visibleWhen: { field: "kategori", equals: "tutup" } },
    ]).success).toBe(false);
    expect(parse([
      { key: "kategori", type: "select", label: "Status", options: ["aktif"] },
      { key: "detail", type: "text", label: "Detail", visibleWhen: { field: "kategori", equals: "aktif" } },
    ]).success).toBe(true);
  });
});
