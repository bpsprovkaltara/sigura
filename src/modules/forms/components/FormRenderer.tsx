"use client";

import Form from "@rjsf/core";
import validator from "@rjsf/validator-ajv8";
import type { RJSFSchema, UiSchema } from "@rjsf/utils";
import { Button } from "@/components/ui/button";
import { formWidgets } from "./widgets";
import { BaseInputTemplate, FieldTemplate, ObjectFieldTemplate } from "./templates";

interface FormRendererProps {
  schema: RJSFSchema;
  uiSchema?: UiSchema;
  formData?: Record<string, unknown>;
  /** Readonly penuh (mis. tampilan review submission) — sembunyikan tombol submit. */
  disabled?: boolean;
  /** Submit sedang diproses — field & tombol nonaktif sementara, tombol tetap tampil. */
  submitting?: boolean;
  submitLabel?: string;
  onSubmit: (data: Record<string, unknown>) => void;
}

/** Renderer form dinamis (JSON Schema → UI) — satu-satunya tempat pakai @rjsf/core, sesuai kontrak modul forms/. */
export function FormRenderer({
  schema,
  uiSchema,
  formData,
  disabled,
  submitting,
  submitLabel = "Kirim",
  onSubmit,
}: FormRendererProps) {
  return (
    <Form
      schema={schema}
      uiSchema={{ "ui:submitButtonOptions": { norender: true }, ...uiSchema }}
      formData={formData}
      validator={validator}
      disabled={disabled || submitting}
      widgets={formWidgets}
      templates={{ BaseInputTemplate, FieldTemplate, ObjectFieldTemplate }}
      onSubmit={({ formData }) => onSubmit(formData as Record<string, unknown>)}
      showErrorList={false}
    >
      {!disabled && (
        <Button type="submit" className="w-full" disabled={submitting}>
          {submitLabel}
        </Button>
      )}
    </Form>
  );
}
