"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FIELD_TYPES, FIELD_TYPE_LABELS, fieldConfigsToSchema, type FieldConfig, type FieldType } from "@/modules/forms/palette";
import { FormRenderer } from "@/modules/forms/components/FormRenderer";
import { publishFormVersion } from "@/modules/forms/actions";

const OPTIONS_TYPES: FieldType[] = ["select", "radio"];

function emptyField(): FieldConfig {
  return { key: "", type: "text", label: "", required: false };
}

export function FormBuilder({ formId, initialFields }: { formId: string; initialFields: FieldConfig[] }) {
  const [fields, setFields] = useState<FieldConfig[]>(initialFields.length > 0 ? initialFields : [emptyField()]);
  const [publishing, setPublishing] = useState(false);

  function update(index: number, patch: Partial<FieldConfig>) {
    setFields((prev) => prev.map((f, i) => (i === index ? { ...f, ...patch } : f)));
  }

  function move(index: number, dir: -1 | 1) {
    setFields((prev) => {
      const next = [...prev];
      const target = index + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  const { schema, uiSchema } = useMemo(() => {
    try {
      return fieldConfigsToSchema(fields.filter((f) => f.key));
    } catch {
      return { schema: { type: "object" as const, properties: {} }, uiSchema: {} };
    }
  }, [fields]);

  async function onPublish() {
    if (fields.some((f) => !f.key || !f.label)) {
      toast.error("Semua field butuh key dan label");
      return;
    }
    setPublishing(true);
    const res = await publishFormVersion({ formId, fields });
    setPublishing(false);

    if (!res.success) {
      toast.error(res.error);
      return;
    }
    toast.success(`FormVersion v${res.version.version} dipublish`);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="flex flex-col gap-3">
        {fields.map((field, i) => (
          <Card key={i}>
            <CardContent className="flex flex-col gap-3 pt-6">
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label>Tipe</Label>
                  <Select value={field.type} onValueChange={(v) => update(i, { type: v as FieldType })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FIELD_TYPES.map((t) => (
                        <SelectItem key={t} value={t}>
                          {FIELD_TYPE_LABELS[t]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label>Key (nama field, tanpa spasi)</Label>
                  <Input
                    value={field.key}
                    onChange={(e) => update(i, { key: e.target.value.replace(/\s+/g, "_") })}
                    placeholder="nama_usaha"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label>Label (ditampilkan ke pengisi)</Label>
                <Input
                  value={field.label}
                  onChange={(e) => update(i, { label: e.target.value })}
                  placeholder="Nama Usaha"
                />
              </div>

              {OPTIONS_TYPES.includes(field.type) && (
                <div className="flex flex-col gap-1.5">
                  <Label>Pilihan (pisahkan koma)</Label>
                  <Input
                    value={(field.options ?? []).join(", ")}
                    onChange={(e) =>
                      update(i, {
                        options: e.target.value
                          .split(",")
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                    placeholder="Kecil, Menengah, Besar"
                  />
                </div>
              )}

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Checkbox
                    id={`req-${i}`}
                    checked={!!field.required}
                    onCheckedChange={(v) => update(i, { required: !!v })}
                  />
                  <Label htmlFor={`req-${i}`} className="font-normal">
                    Wajib diisi
                  </Label>
                </div>
                <div className="flex items-center gap-1">
                  <Button type="button" size="icon" variant="ghost" onClick={() => move(i, -1)} disabled={i === 0}>
                    <ArrowUp className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={() => move(i, 1)}
                    disabled={i === fields.length - 1}
                  >
                    <ArrowDown className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={() => setFields((prev) => prev.filter((_, idx) => idx !== i))}
                    disabled={fields.length === 1}
                  >
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}

        <Button type="button" variant="outline" onClick={() => setFields((prev) => [...prev, emptyField()])}>
          <Plus className="size-4" />
          Tambah Field
        </Button>

        <Button type="button" onClick={onPublish} disabled={publishing} className="mt-2">
          {publishing && <Loader2 className="size-4 animate-spin" />}
          Publish Versi Baru
        </Button>
      </div>

      <div>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Preview</CardTitle>
          </CardHeader>
          <CardContent>
            <FormRenderer schema={schema} uiSchema={uiSchema} onSubmit={() => toast.info("Ini preview — tidak tersimpan")} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
