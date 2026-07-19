import { z } from "zod";
import { FIELD_TYPES, WILAYAH_LEAF_LEVELS } from "./palette";
import { RESERVED_FIELD_KEYS } from "@/modules/submissions/export";

export const createFormSchema = z.object({
  projectId: z.string().cuid(),
  name: z.string().min(3, "Nama minimal 3 karakter").max(200),
  slug: z
    .string()
    .min(3)
    .max(100)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug hanya huruf kecil, angka, dan tanda hubung"),
  description: z.string().max(2000).optional(),
  location: z.enum(["required", "optional", "none"]).default("required"),
  photosMin: z.coerce.number().int().min(0).max(10).default(0),
  photosMax: z.coerce.number().int().min(0).max(10).default(3),
  enumerator: z.boolean().default(false),
  selfSubmission: z.boolean().default(true),
  enforceArea: z.boolean().default(false),
  geotagPhoto: z.boolean().default(false),
});

export type CreateFormInput = z.infer<typeof createFormSchema>;

const fieldConfigSchema = z.object({
  key: z
    .string()
    .min(1)
    .max(60)
    .regex(/^[a-zA-Z][a-zA-Z0-9_]*$/, "Key harus mulai huruf, tanpa spasi")
    .refine((k) => !(RESERVED_FIELD_KEYS as readonly string[]).includes(k), {
      message: "Key ini dipakai kolom meta export, pilih key lain",
    }),
  type: z.enum(FIELD_TYPES),
  label: z.string().min(1, "Label wajib diisi").max(200),
  required: z.boolean().optional(),
  options: z.array(z.string().min(1)).optional(),
  visibleWhen: z
    .object({
      field: z.string().min(1),
      equals: z.union([z.string(), z.number(), z.boolean()]),
    })
    .optional(),
  areaLevel: z.enum(WILAYAH_LEAF_LEVELS).optional(),
});

const DISCRETE_CONDITION_TYPES = new Set(["select", "radio", "checkbox"]);

export const publishFormVersionSchema = z.object({
  formId: z.string().cuid(),
  fields: z.array(fieldConfigSchema).min(1, "Minimal 1 field"),
}).superRefine(({ fields }, ctx) => {
  fields.forEach((field, index) => {
    if (!field.visibleWhen) return;
    const sourceIndex = fields.findIndex((candidate) => candidate.key === field.visibleWhen?.field);
    const issue = (message: string) => ctx.addIssue({
      code: "custom",
      path: ["fields", index, "visibleWhen"],
      message,
    });

    if (sourceIndex < 0) return issue("Field pemicu tidak ditemukan");
    if (sourceIndex >= index) return issue("Field pemicu harus berada sebelum field kondisional");

    const source = fields[sourceIndex];
    if (!DISCRETE_CONDITION_TYPES.has(source.type)) {
      return issue("Field pemicu harus bertipe select, radio, atau checkbox");
    }

    if (source.type === "checkbox") {
      if (typeof field.visibleWhen.equals !== "boolean") issue("Nilai kondisi checkbox harus boolean");
      return;
    }

    if (!source.options?.includes(String(field.visibleWhen.equals))) {
      issue("Nilai kondisi harus termasuk pilihan field pemicu");
    }
  });
});

export type PublishFormVersionInput = z.infer<typeof publishFormVersionSchema>;
