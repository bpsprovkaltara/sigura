"use client";

import { useEffect, useMemo, useState } from "react";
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
import { AREA_CASCADE_LEVELS, type AreaLevelName } from "../palette";
import { loadAreasDexie, loadAreasSession, type AreaDataset, type AreaRow } from "../areas";

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/** Resize dan kompres foto enumerator sebelum disimpan ke outbox. */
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

/** multiselect: checkbox per opsi, value = string[] (rjsf ArrayAsMultiSelect meneruskan enumOptions & value array persis seperti SelectWidget). */
export const CheckboxesWidget = ({ id, options, value, disabled, readonly, onChange }: WidgetProps) => {
  const { enumOptions } = options;
  const selected: string[] = Array.isArray(value) ? value : [];

  function toggle(optValue: string, checked: boolean) {
    const next = checked ? [...selected, optValue] : selected.filter((v) => v !== optValue);
    onChange(next.length > 0 ? next : undefined);
  }

  return (
    <div className="flex flex-col gap-2">
      {(enumOptions ?? []).map(({ value: optValue, label }) => (
        <div key={String(optValue)} className="flex items-center gap-2">
          <Checkbox
            id={`${id}-${optValue}`}
            checked={selected.includes(String(optValue))}
            disabled={disabled || readonly}
            onCheckedChange={(checked) => toggle(String(optValue), !!checked)}
          />
          <Label htmlFor={`${id}-${optValue}`} className="font-normal">
            {label}
          </Label>
        </div>
      ))}
    </div>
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
              aria-label="Hapus foto"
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
              aria-label="Hapus foto"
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

const AREA_LEVEL_LABEL: Record<AreaLevelName, string> = {
  PROVINSI: "Provinsi",
  KABUPATEN: "Kabupaten/Kota",
  KECAMATAN: "Kecamatan",
  DESA: "Desa/Kelurahan",
  SLS: "SLS",
  SUB_SLS: "Sub-SLS",
};

/** areas → Map(parentCode|"__root" -> children) + Map(code -> area), dipakai AreaWidget buat filter O(1) tiap level. */
function useAreaLookups(areas: AreaRow[] | null) {
  const byParent = useMemo(() => {
    const map = new Map<string, AreaRow[]>();
    for (const a of areas ?? []) {
      const key = a.parentCode ?? "__root";
      const bucket = map.get(key);
      if (bucket) bucket.push(a);
      else map.set(key, [a]);
    }
    return map;
  }, [areas]);

  const byCode = useMemo(() => new Map((areas ?? []).map((a) => [a.code, a])), [areas]);

  return { byParent, byCode };
}

/** Widget cascading wilayah — N `<Select>` berantai PROVINSI..areaLevel, disaring di memori dari `loader()`. */
function makeAreaWidget(loader: () => Promise<AreaDataset | null>) {
  return function AreaWidgetImpl({ id, value, disabled, readonly, options, onChange, registry }: WidgetProps) {
    const areaLevel = ((options as { areaLevel?: AreaLevelName }).areaLevel ?? "SLS") as AreaLevelName;
    const levels = AREA_CASCADE_LEVELS.slice(0, AREA_CASCADE_LEVELS.indexOf(areaLevel as (typeof AREA_CASCADE_LEVELS)[number]) + 1);

    const [areas, setAreas] = useState<AreaRow[] | null>(null);
    const [cacheMissing, setCacheMissing] = useState(false);
    useEffect(() => {
      let alive = true;
      loader().then((dataset) => {
        if (!alive) return;
        setAreas(dataset?.areas ?? []);
        setCacheMissing(!dataset);
        if (dataset) {
          const context = registry.formContext as
            | { onAreaVersionResolved?: (versionCode: string) => void }
            | undefined;
          context?.onAreaVersionResolved?.(dataset.versionCode);
        }
      });
      return () => {
        alive = false;
      };
    }, [registry.formContext]);
    const { byParent, byCode } = useAreaLookups(areas);

    // Rekonstruksi rantai terpilih dari value (kode daun) via parentCode — dipakai saat resume draft/preview.
    const initialChain = useMemo(() => {
      if (!areas || typeof value !== "string" || !value) return [];
      const chain: string[] = [];
      let current = byCode.get(value);
      while (current) {
        chain.unshift(current.code);
        current = current.parentCode ? byCode.get(current.parentCode) : undefined;
      }
      return chain;
      // eslint-disable-next-line react-hooks/exhaustive-deps -- byCode berubah identitas tiap render tapi isinya stabil selama `areas` sama
    }, [areas, value]);

    const [selected, setSelected] = useState<string[]>([]);
    useEffect(() => {
      if (initialChain.length > 0) setSelected(initialChain);
    }, [initialChain]);

    function selectAt(levelIdx: number, code: string) {
      const next = selected.slice(0, levelIdx);
      next[levelIdx] = code;
      setSelected(next);
      onChange(levelIdx === levels.length - 1 ? code : undefined);
    }

    if (areas === null) {
      return <p className="text-sm text-muted-foreground">Memuat data wilayah...</p>;
    }

    if (cacheMissing) {
      return (
        <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          Data wilayah belum tersedia offline. Hubungkan perangkat dan buka form ini sekali untuk mengunduh wilayah.
        </p>
      );
    }

    return (
      <div className="flex flex-col gap-2">
        {levels.map((lvl, i) => {
          const parentKey = i === 0 ? "__root" : selected[i - 1];
          const opts = parentKey ? (byParent.get(parentKey) ?? []) : [];
          return (
            <Select
              key={lvl}
              value={selected[i] ?? undefined}
              onValueChange={(v) => selectAt(i, v)}
              disabled={disabled || readonly || (i > 0 && !selected[i - 1])}
            >
              <SelectTrigger id={i === 0 ? id : undefined} className="w-full">
                <SelectValue placeholder={`Pilih ${AREA_LEVEL_LABEL[lvl]}...`} />
              </SelectTrigger>
              <SelectContent>
                {opts.map((a) => (
                  <SelectItem key={a.code} value={a.code}>
                    {a.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          );
        })}
      </div>
    );
  };
}

/** Publik/admin/builder-preview: cache sessionStorage. */
export const AreaWidget = makeAreaWidget(loadAreasSession);
/** Enumerator lapangan: cache Dexie — cascading tetap jalan offline. */
export const OutboxAreaWidget = makeAreaWidget(loadAreasDexie);

export const formWidgets = {
  TextareaWidget,
  CheckboxWidget,
  RadioWidget,
  SelectWidget,
  PhotoWidget,
  CheckboxesWidget,
  AreaWidget,
};
