"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, GripVertical, Loader2, Plus, Trash2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  FIELD_TYPES,
  FIELD_TYPE_LABELS,
  WILAYAH_LEAF_LEVELS,
  fieldConfigsToSchema,
  type FieldConfig,
  type FieldType,
} from "@/modules/forms/palette";
import { FormRenderer } from "@/modules/forms/components/FormRenderer";
import { publishFormVersion } from "@/modules/forms/actions";
import { RESERVED_FIELD_KEYS } from "@/modules/submissions/export";
import { cn } from "@/lib/utils";

const OPTIONS_TYPES: FieldType[] = ["select", "radio", "multiselect"];
// Field pengendali "Tampilkan hanya jika" dibatasi ke tipe bernilai diskrit — cegah
// siklus & nilai tak terhitung tanpa perlu penyelesai graf (hanya field di atasnya yang dipilihkan).
const CONDITION_SOURCE_TYPES: FieldType[] = ["select", "radio", "checkbox"];
const NO_CONDITION = "__none";

// uid: identitas stabil buat React key + drag-drop reorder — client-only, tidak pernah dikirim ke publishFormVersion.
type BuilderField = FieldConfig & { uid: string };

function emptyField(): BuilderField {
  return { uid: crypto.randomUUID(), key: "", type: "text", label: "", required: false };
}

/** Nilai yang bisa dipilih untuk field pengendali `f` (select/radio pakai options, checkbox Ya/Tidak). */
function conditionValues(f: FieldConfig): { value: string; label: string }[] {
  if (f.type === "checkbox") return [{ value: "true", label: "Ya" }, { value: "false", label: "Tidak" }];
  return (f.options ?? []).map((o) => ({ value: o, label: o }));
}

function parseConditionValue(f: FieldConfig, raw: string): string | boolean {
  return f.type === "checkbox" ? raw === "true" : raw;
}

/** Blok "Tampilkan hanya jika" — select field pengendali + select nilai. */
function ConditionEditor({
  field,
  candidates,
  onChange,
}: {
  field: FieldConfig;
  candidates: FieldConfig[];
  onChange: (visibleWhen: FieldConfig["visibleWhen"]) => void;
}) {
  const source = candidates.find((c) => c.key === field.visibleWhen?.field);
  return (
    <div className="flex flex-col gap-1.5 border-t pt-3">
      <Label>Tampilkan hanya jika (opsional)</Label>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Select
          value={field.visibleWhen?.field ?? NO_CONDITION}
          onValueChange={(v) => {
            if (v === NO_CONDITION) return onChange(undefined);
            const target = candidates.find((c) => c.key === v)!;
            const firstValue = conditionValues(target)[0]?.value ?? "";
            onChange({ field: v, equals: parseConditionValue(target, firstValue) });
          }}
        >
          <SelectTrigger>
            <SelectValue placeholder="Tanpa kondisi" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_CONDITION}>Tanpa kondisi</SelectItem>
            {candidates.map((c) => (
              <SelectItem key={c.key} value={c.key}>
                {c.label || c.key}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {source && field.visibleWhen && (
          <Select
            value={String(field.visibleWhen.equals)}
            onValueChange={(v) => onChange({ field: source.key, equals: parseConditionValue(source, v) })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {conditionValues(source).map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
    </div>
  );
}

export function FormBuilder({ formId, initialFields }: { formId: string; initialFields: FieldConfig[] }) {
  const [fields, setFields] = useState<BuilderField[]>(
    initialFields.length > 0 ? initialFields.map((f) => ({ ...f, uid: crypto.randomUUID() })) : [emptyField()]
  );
  const [publishing, setPublishing] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [deleteIndex, setDeleteIndex] = useState<number | null>(null);

  function update(index: number, patch: Partial<FieldConfig>) {
    setFields((prev) => prev.map((f, i) => (i === index ? { ...f, ...patch } : f)));
  }

  function reorder(from: number, to: number) {
    setFields((prev) => {
      if (from === to || from < 0 || to < 0 || from >= prev.length || to >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  }

  function move(index: number, dir: -1 | 1) {
    reorder(index, index + dir);
  }

  function confirmDelete() {
    if (deleteIndex === null) return;
    setFields((prev) => prev.filter((_, idx) => idx !== deleteIndex));
    setDeleteIndex(null);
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
    // Cermin cek server (publishFormVersionSchema) — umpan balik cepat, server tetap penjaga sebenarnya.
    if (fields.some((f) => (RESERVED_FIELD_KEYS as readonly string[]).includes(f.key))) {
      toast.error("Ada key yang dipakai kolom meta export (mis. status), pilih key lain");
      return;
    }
    setPublishing(true);
    // uid cuma identitas React key di client — publishFormVersionSchema (zod) tidak
    // mengenalnya dan otomatis membuangnya (default strip), jadi tidak ikut ke builderConfig.
    const res = await publishFormVersion({ formId, fields });
    setPublishing(false);

    if (!res.success) {
      toast.error(res.error);
      return;
    }
    toast.success(`FormVersion v${res.version.version} dipublish`);
  }

  const fieldsPanel = (
    <div className="flex flex-col gap-3">
        {fields.map((field, i) => (
          <Card
            key={field.uid}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (dragIndex !== null) reorder(dragIndex, i);
              setDragIndex(null);
            }}
            className={cn("transition-opacity duration-fast ease-out animate-in fade-in-0 duration-base ease-out", dragIndex === i && "opacity-50")}
          >
            <CardContent className="flex flex-col gap-3">
              <button
                type="button"
                draggable
                onDragStart={() => setDragIndex(i)}
                onDragEnd={() => setDragIndex(null)}
                className="flex w-fit cursor-grab items-center text-muted-foreground transition-colors duration-fast ease-out hover:text-foreground active:cursor-grabbing"
                aria-label="Seret untuk urutkan"
              >
                <GripVertical className="size-4" />
              </button>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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

              {field.type === "wilayah" && (
                <div className="flex flex-col gap-1.5">
                  <Label>Level wilayah (daun cascading)</Label>
                  <Select
                    value={field.areaLevel ?? "SLS"}
                    onValueChange={(v) => update(i, { areaLevel: v as FieldConfig["areaLevel"] })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {WILAYAH_LEAF_LEVELS.map((lvl) => (
                        <SelectItem key={lvl} value={lvl}>
                          {lvl}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {(() => {
                const candidates = fields.slice(0, i).filter((c) => c.key && CONDITION_SOURCE_TYPES.includes(c.type));
                return (
                  candidates.length > 0 && (
                    <ConditionEditor
                      field={field}
                      candidates={candidates}
                      onChange={(visibleWhen) => update(i, { visibleWhen })}
                    />
                  )
                );
              })()}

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
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={() => move(i, -1)}
                    disabled={i === 0}
                    aria-label="Pindah ke atas"
                  >
                    <ArrowUp className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={() => move(i, 1)}
                    disabled={i === fields.length - 1}
                    aria-label="Pindah ke bawah"
                  >
                    <ArrowDown className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={() => setDeleteIndex(i)}
                    disabled={fields.length === 1}
                    aria-label="Hapus field"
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
  );

  const previewPanel = (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Preview</CardTitle>
      </CardHeader>
      <CardContent>
        <FormRenderer schema={schema} uiSchema={uiSchema} onSubmit={() => toast.info("Ini preview — tidak tersimpan")} />
      </CardContent>
    </Card>
  );

  return (
    <>
      <div className="lg:hidden">
        <Tabs defaultValue="fields">
          <TabsList className="w-full">
            <TabsTrigger value="fields" className="flex-1">Fields</TabsTrigger>
            <TabsTrigger value="preview" className="flex-1">Preview</TabsTrigger>
          </TabsList>
          <TabsContent value="fields">{fieldsPanel}</TabsContent>
          <TabsContent value="preview">{previewPanel}</TabsContent>
        </Tabs>
      </div>
      <div className="hidden gap-6 lg:grid lg:grid-cols-2">
        {fieldsPanel}
        {previewPanel}
      </div>

      <AlertDialog open={deleteIndex !== null} onOpenChange={(open) => !open && setDeleteIndex(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus field ini?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteIndex !== null && fields[deleteIndex]?.label
                ? `Field "${fields[deleteIndex].label}" akan dihapus dari form. Perubahan baru berlaku setelah kamu publish versi baru.`
                : "Field akan dihapus dari form. Perubahan baru berlaku setelah kamu publish versi baru."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className={buttonVariants({ variant: "destructive" })}>
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
