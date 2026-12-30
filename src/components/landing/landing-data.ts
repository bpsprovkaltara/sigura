import { COLORS } from "@/components/thematic-map/map-style";
import type { MapPalette } from "@/components/patterns/map-style";
import data from "./kaltara.json";

/** 0 pembuka, 1 di lapangan, 2 pemeriksaan, 3 peta tematik. */
export type LandingStep = 0 | 1 | 2 | 3;
export type SampleStatus = "PENDING" | "APPROVED" | "REJECTED" | "REVISION";

export interface LandingMapProps {
  step: LandingStep;
  /** Status isian contoh yang diputuskan pengunjung, menurut indeks titik. */
  decisions: Record<number, SampleStatus>;
  /** PROTOTIPE: nomor usulan tampilan yang dinyalakan lewat `?usulan=1,2,3,4`. */
  usulan?: ReadonlySet<number>;
}

export const TARAKAN: [number, number] = [117.6, 3.33];
export const PROVINCE: [number, number] = [116.45, 2.85];
export const PROVINCE_SPAN = 3.7;
const COLUMN_HEIGHT = 34_000;
const SLAB_HEIGHT = 45_000;
/** Letak label tiap kabupaten/kota, kira-kira di tengah wilayahnya. */
export const LABEL_AT: Record<string, [number, number]> = {
  Malinau: [115.75, 2.4],
  Bulungan: [117.4, 2.3],
  "Tana Tidung": [116.85, 3.5],
  Nunukan: [116.1, 4.1],
  "Kota Tarakan": [117.6, 3.33],
};
export const LABEL_CLASS =
  "border border-foreground bg-card px-1 py-0.5 text-center font-sans text-[10px] leading-tight text-foreground sm:px-2 sm:py-1 sm:text-xs";
export const LABEL_VALUE_CLASS = "block font-display text-sm tabular-nums sm:text-base";
export const PIN_CLASS = "size-6 rotate-45 border-4 border-background bg-primary outline-2 outline-primary";

export const points = data.points as [number, number, string, SampleStatus][];
export const areas = data.areas as unknown as GeoJSON.FeatureCollection<GeoJSON.MultiPolygon, { name: string }>;

export const statusColor = ({ status }: MapPalette): Record<SampleStatus, string> => ({
  APPROVED: status.approved,
  PENDING: status.pending,
  REJECTED: status.rejected,
  REVISION: status.revised,
});

export const clamp = (value: number) => Math.min(1, Math.max(0, value));
export const easeOut = (value: number) => 1 - (1 - value) ** 4;
/** Tiang tumbuh bergelombang dari barat ke timur. */
export const columnHeight = (lng: number, progress: number) =>
  COLUMN_HEIGHT * easeOut(clamp((progress - ((lng - 115) / 3) * 0.45) / 0.55));
/** Jeda sebelum tinggi berubah (balok menunggu kamera hampir tiba) dan lamanya, dalam milidetik. */
export const growthDelay = (step: LandingStep) => (step === 3 ? 1400 : 300);
export const GROWTH_DURATION = 1800;

/** Jumlah isian disetujui, tinggi balok (meter), dan warna tiap kabupaten/kota. */
export function summarize(decisions: LandingMapProps["decisions"]) {
  const totals = areas.features.map(
    ({ properties }) =>
      points.filter(([, , name, status], id) => name === properties.name && (decisions[id] ?? status) === "APPROVED").length,
  );
  const most = Math.max(...totals);
  return totals.map((total) => ({
    total,
    height: (total / most) * SLAB_HEIGHT,
    shade: COLORS[Math.min(COLORS.length - 1, Math.floor((total / most) * COLORS.length))],
  }));
}

/** PROTOTIPE usulan 3: jarak tiap titik dari Tarakan (0 dekat, 1 terjauh), untuk tiang yang tumbuh menyebar dari sana. */
const reach = (lng: number, lat: number) => Math.hypot(lng - TARAKAN[0], lat - TARAKAN[1]);
const farthest = Math.max(...points.map(([lng, lat]) => reach(lng, lat)));
export const rippleHeight = (lng: number, lat: number, progress: number) =>
  columnHeight(115, (0.55 * (progress - (reach(lng, lat) / farthest) * 0.55)) / 0.45);
