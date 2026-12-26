"use client";

import { useMemo, useState } from "react";
import Form from "@rjsf/core";
import validator from "@rjsf/validator-ajv8";
import type { RJSFSchema, UiSchema } from "@rjsf/utils";
import { Button } from "@/components/ui/button";
import { formWidgets } from "./widgets";
import { BaseInputTemplate, FieldTemplate, ObjectFieldTemplate } from "./templates";
import type { VisibleWhen } from "../palette";

interface FormRendererProps {
  schema: RJSFSchema;
  uiSchema?: UiSchema;
  formData?: Record<string, unknown>;
  /** Readonly penuh (mis. tampilan review submission) — sembunyikan tombol submit. */
  disabled?: boolean;
  /** Submit sedang diproses — field & tombol nonaktif sementara, tombol tetap tampil. */
  submitting?: boolean;
  submitLabel?: string;
  /** Override widget tertentu (mis. enumerator pakai OutboxPhotoWidget) — di-merge di atas default formWidgets. */
  widgets?: Record<string, unknown>;
  /** Data non-schema yang diteruskan rjsf ke tiap widget lewat props.formContext (mis. { geoReady }). */
  formContext?: Record<string, unknown>;
  onSubmit: (data: Record<string, unknown>) => void;
}

/** Renderer form dinamis (JSON Schema → UI) — satu-satunya tempat pakai @rjsf/core, sesuai kontrak modul forms/. */
export function FormRenderer({
  schema,
  uiSchema,
  formData: initialFormData,
  disabled,
  submitting,
  submitLabel = "Kirim",
  widgets,
  formContext,
  onSubmit,
}: FormRendererProps) {
  // Controlled: perlu data live buat menentukan visibilitas field berkondisi (visibleWhen).
  const [data, setData] = useState<Record<string, unknown>>(initialFormData ?? {});

  // Field dengan ui:options.visibleWhen yang nilai pengendalinya belum/tidak cocok → disembunyikan.
  const hiddenKeys = useMemo(() => {
    const hidden = new Set<string>();
    if (!uiSchema) return hidden;
    for (const [key, fieldUi] of Object.entries(uiSchema)) {
      const visibleWhen = (fieldUi as { "ui:options"?: { visibleWhen?: VisibleWhen } } | undefined)?.[
        "ui:options"
      ]?.visibleWhen;
      if (visibleWhen && data[visibleWhen.field] !== visibleWhen.equals) hidden.add(key);
    }
    return hidden;
  }, [uiSchema, data]);

  const effectiveUiSchema = useMemo(() => {
    if (hiddenKeys.size === 0) return uiSchema;
    const next: UiSchema = { ...uiSchema };
    for (const key of hiddenKeys) {
      next[key] = { ...(next[key] as object | undefined), "ui:widget": "hidden" };
    }
    return next;
  }, [uiSchema, hiddenKeys]);

  function handleSubmit(submitted: Record<string, unknown>) {
    // Buang key tersembunyi dari payload — kalau tidak, jawaban basi dari cabang
    // yang sudah tidak berlaku ikut tersimpan.
    const cleaned = { ...submitted };
    for (const key of hiddenKeys) delete cleaned[key];
    onSubmit(cleaned);
  }

  return (
    <Form
      schema={schema}
      uiSchema={{ "ui:submitButtonOptions": { norender: true }, ...effectiveUiSchema }}
      formData={data}
      validator={validator}
      disabled={disabled || submitting}
      widgets={{ ...formWidgets, ...widgets }}
      formContext={formContext}
      templates={{ BaseInputTemplate, FieldTemplate, ObjectFieldTemplate }}
      onChange={({ formData }) => setData((formData as Record<string, unknown>) ?? {})}
      onSubmit={({ formData }) => handleSubmit((formData as Record<string, unknown>) ?? {})}
      showErrorList={false}
    >
      {!disabled && (
        <Button type="submit" size="lg" className="mt-6 w-full" loading={submitting}>
          {submitLabel}
        </Button>
      )}
    </Form>
  );
}
