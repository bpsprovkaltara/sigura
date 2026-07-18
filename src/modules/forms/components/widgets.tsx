"use client";

import type { WidgetProps } from "@rjsf/utils";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Camera, X } from "lucide-react";
import { Button } from "@/components/ui/button";

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/** Resize+compress via canvas — angka sama dengan src/components/camera/CameraCapture.tsx. */
function compressDataUrl(dataUrl: string, maxWidth = 800, maxHeight = 600, quality = 0.6): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(maxWidth / img.width, maxHeight / img.height, 1);
      const canvas = document.createElement("canvas");
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("Canvas tidak didukung"));
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = reject;
    img.src = dataUrl;
  });
}

export const TextareaWidget = ({ id, value, required, disabled, readonly, placeholder, onChange, onBlur }: WidgetProps) => (
  <Textarea
    id={id}
    value={value ?? ""}
    required={required}
    disabled={disabled || readonly}
    placeholder={placeholder}
    onChange={(e) => onChange(e.target.value === "" ? undefined : e.target.value)}
    onBlur={(e) => onBlur?.(id, e.target.value)}
  />
);

export const CheckboxWidget = ({ id, value, disabled, readonly, label, onChange }: WidgetProps) => (
  <div className="flex items-center gap-2">
    <Checkbox
      id={id}
      checked={!!value}
      disabled={disabled || readonly}
      onCheckedChange={(checked) => onChange(!!checked)}
    />
    <Label htmlFor={id} className="font-normal">
      {label}
    </Label>
  </div>
);

export const RadioWidget = ({ id, options, value, required, disabled, readonly, onChange }: WidgetProps) => {
  const { enumOptions } = options;
  return (
    <RadioGroup
      value={value ?? ""}
      onValueChange={onChange}
      className="gap-2"
      disabled={disabled || readonly}
      required={required}
    >
      {(enumOptions ?? []).map(({ value: optValue, label }) => (
        <div key={String(optValue)} className="flex items-center gap-2">
          <RadioGroupItem value={String(optValue)} id={`${id}-${optValue}`} />
          <Label htmlFor={`${id}-${optValue}`} className="font-normal">
            {label}
          </Label>
        </div>
      ))}
    </RadioGroup>
  );
};

export const SelectWidget = ({ id, options, value, disabled, readonly, placeholder, onChange }: WidgetProps) => {
  const { enumOptions } = options;
  return (
    <Select
      value={value ?? undefined}
      onValueChange={onChange}
      disabled={disabled || readonly}
    >
      <SelectTrigger id={id} className="w-full">
        <SelectValue placeholder={placeholder || "Pilih..."} />
      </SelectTrigger>
      <SelectContent>
        {(enumOptions ?? []).map(({ value: optValue, label }) => (
          <SelectItem key={String(optValue)} value={String(optValue)}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};

/** Foto: capture kamera native (`capture="environment"`) → base64 data-url, format JSON Schema standar `format: "data-url"`. */
export const PhotoWidget = ({ id, value, disabled, readonly, onChange }: WidgetProps) => {
  const preview = typeof value === "string" ? value : undefined;

  return (
    <div className="space-y-2">
      {preview ? (
        <div className="relative w-40">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="Foto" className="w-40 rounded-md border object-cover" />
          {!disabled && !readonly && (
            <Button
              type="button"
              variant="destructive"
              size="icon"
              className="absolute -right-2 -top-2 size-6"
              onClick={() => onChange(undefined)}
            >
              <X className="size-3.5" />
            </Button>
          )}
        </div>
      ) : (
        <Button type="button" variant="outline" disabled={disabled || readonly} asChild>
          <label htmlFor={id} className="cursor-pointer">
            <Camera className="size-4" />
            Ambil Foto
            <input
              id={id}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              disabled={disabled || readonly}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) onChange(await fileToDataUrl(file));
              }}
            />
          </label>
        </Button>
      )}
    </div>
  );
};

/**
 * Foto enumerator (lapangan/outbox): sama seperti PhotoWidget, tapi tombol
 * nonaktif sampai GPS fix ada (formContext.geoReady) dan hasil dikompresi
 * sebelum masuk outbox — foto offline bisa numpuk sebelum sempat sync.
 */
export const OutboxPhotoWidget = ({ id, value, disabled, readonly, onChange, registry }: WidgetProps) => {
  const preview = typeof value === "string" ? value : undefined;
  // formContext bukan prop widget langsung — rjsf hanya meneruskannya lewat registry.
  const geoReady = !!(registry.formContext as { geoReady?: boolean } | undefined)?.geoReady;

  return (
    <div className="space-y-2">
      {preview ? (
        <div className="relative w-40">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="Foto" className="w-40 rounded-md border object-cover" />
          {!disabled && !readonly && (
            <Button
              type="button"
              variant="destructive"
              size="icon"
              className="absolute -right-2 -top-2 size-6"
              onClick={() => onChange(undefined)}
            >
              <X className="size-3.5" />
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-1">
          <Button type="button" variant="outline" disabled={disabled || readonly || !geoReady} asChild>
            <label htmlFor={id} className={geoReady ? "cursor-pointer" : "cursor-not-allowed"}>
              <Camera className="size-4" />
              Ambil Foto
              <input
                id={id}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                disabled={disabled || readonly || !geoReady}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) onChange(await compressDataUrl(await fileToDataUrl(file)));
                }}
              />
            </label>
          </Button>
          {!geoReady && <p className="text-xs text-muted-foreground">Tunggu GPS aktif...</p>}
        </div>
      )}
    </div>
  );
};

export const formWidgets = {
  TextareaWidget,
  CheckboxWidget,
  RadioWidget,
  SelectWidget,
  PhotoWidget,
};
