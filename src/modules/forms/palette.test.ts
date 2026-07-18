import { describe, expect, test } from "bun:test";
import { fieldConfigsToSchema, type FieldConfig } from "./palette";
import { validateAnswers } from "./validate";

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
