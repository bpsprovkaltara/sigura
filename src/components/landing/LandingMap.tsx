"use client";

import { useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";
import { MAP_LABEL_LAYER } from "@/components/patterns/map-style";
import { COLORS } from "@/components/thematic-map/map-style";
import { useBaseMap } from "@/hooks/useBaseMap";
import data from "./kaltara.json";

/** 0 pembuka, 1 di lapangan, 2 pemeriksaan, 3 peta tematik. */
export type LandingStep = 0 | 1 | 2 | 3;
export type SampleStatus = "PENDING" | "APPROVED" | "REJECTED" | "REVISION";

interface LandingMapProps {
  step: LandingStep;
  /** Status isian contoh yang diputuskan pengunjung, menurut indeks titik. */
  decisions: Record<number, SampleStatus>;
}

type Expression = maplibregl.ExpressionSpecification;

const TARAKAN: [number, number] = [117.6, 3.33];
const PROVINCE: [number, number] = [116.45, 2.85];
const PROVINCE_SPAN = 3.7;
const COLUMN_HEIGHT = 34_000;
const SLAB_HEIGHT = 45_000;
/** Letak label tiap kabupaten/kota, kira-kira di tengah wilayahnya. */
const LABEL_AT: Record<string, [number, number]> = {
  Malinau: [115.75, 2.4],
  Bulungan: [117.4, 2.3],
  "Tana Tidung": [116.85, 3.5],
  Nunukan: [116.1, 4.1],
  "Kota Tarakan": [117.6, 3.33],
};

const points = data.points as [number, number, string, SampleStatus][];
const areas = data.areas as unknown as GeoJSON.FeatureCollection<GeoJSON.MultiPolygon, { name: string }>;
const clamp = (value: number) => Math.min(1, Math.max(0, value));
const easeOut = (value: number) => 1 - (1 - value) ** 4;

const square = ([lng, lat]: [number, number], half: number) => [
  [lng - half, lat - half],
  [lng + half, lat - half],
  [lng + half, lat + half],
  [lng - half, lat + half],
  [lng - half, lat - half],
];

function camera(map: maplibregl.Map, step: LandingStep): maplibregl.JumpToOptions {
  const { clientWidth: width, clientHeight: height } = map.getContainer();
  const wide = width >= 1024;
  const none = { top: 0, right: 0, bottom: 0, left: 0 };
  const padding = wide
    ? { ...none, left: width * 0.4 }
    : step === 0
      ? { ...none, top: height * 0.46 }
      : { ...none, bottom: height * 0.46 };
  if (step === 1) return { center: [points[0][0], points[0][1]], zoom: 16.8, pitch: 60, bearing: 28, padding };
  if (step === 2) return { center: TARAKAN, zoom: wide ? 11.4 : 10.6, pitch: 0, bearing: 0, padding };
  const room = wide ? Math.min(width * 0.56, height) : Math.min(width * 0.92, height * 0.5);
  const zoom = Math.log2((room * 360) / (PROVINCE_SPAN * 512));
  return { center: PROVINCE, zoom, ...(step === 0 ? { pitch: 52, bearing: -18 } : { pitch: 45, bearing: 12 }), padding };
}

/** Peta latar halaman depan: satu peta yang kameranya mengikuti bagian yang sedang dibaca. */
export default function LandingMap({ step, decisions }: LandingMapProps) {
  const { container, map, loaded, palette } = useBaseMap({ center: PROVINCE, zoom: 6.4, interactive: false });
  // Tinggi terakhir disimpan supaya gerak berikutnya mulai dari keadaan sekarang.
  const height = useRef({ columns: 0, slabs: 0 });
  const arrived = useRef(false);

  useEffect(() => {
    if (!loaded) return;
    const m = loaded.map;
    const status = ["to-color", ["coalesce", ["feature-state", "color"], palette.status.approved]] as Expression;
    const raised = ["coalesce", ["feature-state", "height"], 0] as Expression;
    const fade = { duration: 500 };
    // Cahaya bawaan terlalu kuat; warna balok harus tetap sama dengan peta tematik.
    m.setLight({ anchor: "viewport", color: "white", intensity: 0.2 });

    m.addSource("wilayah", {
      type: "geojson",
      data: areas,
      attribution: "Batas wilayah: BPS, OCHA ROAP (CC BY 3.0 IGO)",
    });
    m.addSource("titik", {
      type: "geojson",
      data: {
        type: "FeatureCollection",
        features: points.map(([lng, lat], id) => ({
          type: "Feature",
          id,
          properties: {},
          geometry: { type: "Point", coordinates: [lng, lat] },
        })),
      },
    });
    m.addSource("tiang", {
      type: "geojson",
      data: {
        type: "FeatureCollection",
        features: points.map(([lng, lat], id) => ({
          type: "Feature",
          id,
          properties: {},
          geometry: { type: "Polygon", coordinates: [square([lng, lat], 0.014)] },
        })),
      },
    });

    m.addLayer(
      { id: "wilayah-isi", type: "fill", source: "wilayah", paint: { "fill-color": palette.area, "fill-opacity-transition": fade } },
      "ds-water",
    );
    m.addLayer(
      {
        id: "wilayah-garis",
        type: "line",
        source: "wilayah",
        paint: { "line-color": palette.outline, "line-width": 1.2, "line-opacity-transition": fade },
      },
      MAP_LABEL_LAYER,
    );
    m.addLayer(
      {
        id: "gedung",
        type: "fill-extrusion",
        source: "ds-base",
        "source-layer": "building",
        minzoom: 14,
        paint: {
          "fill-extrusion-color": palette.area,
          "fill-extrusion-height": ["coalesce", ["get", "render_height"], 6],
        },
      },
      MAP_LABEL_LAYER,
    );
    m.addLayer(
      {
        id: "wilayah-balok",
        type: "fill-extrusion",
        source: "wilayah",
        paint: { "fill-extrusion-color": status, "fill-extrusion-height": raised, "fill-extrusion-opacity-transition": fade },
      },
      MAP_LABEL_LAYER,
    );
    m.addLayer(
      {
        id: "tiang",
        type: "fill-extrusion",
        source: "tiang",
        paint: { "fill-extrusion-color": status, "fill-extrusion-height": raised, "fill-extrusion-opacity-transition": fade },
      },
      MAP_LABEL_LAYER,
    );
    m.addLayer(
      {
        id: "titik",
        type: "circle",
        source: "titik",
        paint: {
          "circle-color": status,
          "circle-radius": 8,
          "circle-stroke-color": palette.ring,
          "circle-stroke-width": 2,
          "circle-opacity-transition": fade,
          "circle-stroke-opacity-transition": fade,
        },
      },
      MAP_LABEL_LAYER,
    );
  }, [loaded, palette]);

  // Kamera hanya bergerak saat bagian berganti, bukan saat tema atau keputusan berubah.
  useEffect(() => {
    if (!map) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const target = camera(map, step);
    if (still) map.jumpTo(target);
    else if (step === 0 && !arrived.current) map.easeTo({ ...target, duration: 2600, easing: easeOut });
    else map.flyTo({ ...target, duration: 2800, curve: 1.3 });
    arrived.current = true;
    // Atribusi terbuka di pembuka, lalu ringkas supaya tidak tertutup kartu di ponsel.
    if (step > 0) {
      const credit = map.getContainer().querySelector(".maplibregl-ctrl-attrib");
      credit?.classList.remove("maplibregl-compact-show");
      credit?.removeAttribute("open");
    }
    const onResize = () => map.jumpTo(camera(map, step));
    map.on("resize", onResize);
    return () => {
      map.off("resize", onResize);
    };
  }, [map, step]);

  useEffect(() => {
    if (!loaded) return;
    const m = loaded.map;
    const statusOf = (id: number) => decisions[id] ?? points[id][3];
    const color = {
      APPROVED: palette.status.approved,
      PENDING: palette.status.pending,
      REJECTED: palette.status.rejected,
      REVISION: palette.status.revised,
    };
    const totals = areas.features.map(
      ({ properties }) => points.filter(([, , name], id) => name === properties.name && statusOf(id) === "APPROVED").length,
    );
    const most = Math.max(...totals);
    const slabHeight = (index: number) => (totals[index] / most) * SLAB_HEIGHT;

    const province = step === 0 || step === 3;
    m.setPaintProperty("wilayah-isi", "fill-opacity", province ? 1 : 0);
    m.setPaintProperty("wilayah-garis", "line-opacity", province ? 1 : 0);
    m.setPaintProperty("tiang", "fill-extrusion-opacity", step === 0 ? 0.95 : 0);
    m.setPaintProperty("wilayah-balok", "fill-extrusion-opacity", step === 3 ? 0.95 : 0);
    m.setPaintProperty("titik", "circle-opacity", step === 2 ? 1 : 0);
    m.setPaintProperty("titik", "circle-stroke-opacity", step === 2 ? 1 : 0);
    m.setPaintProperty(MAP_LABEL_LAYER, "text-opacity", province ? 0 : 1);

    points.forEach((_, id) => {
      m.setFeatureState({ source: "titik", id }, { color: color[statusOf(id)] });
      m.setFeatureState({ source: "tiang", id }, { color: palette.status.approved });
    });
    areas.features.forEach(({ id }, index) => {
      const shade = COLORS[Math.min(COLORS.length - 1, Math.floor((totals[index] / most) * COLORS.length))];
      m.setFeatureState({ source: "wilayah", id: id! }, { color: shade });
    });

    const from = { ...height.current };
    const to = { columns: step === 0 ? 1 : 0, slabs: step === 3 ? 1 : 0 };
    const draw = () => {
      const { columns, slabs } = height.current;
      points.forEach(([lng], id) => {
        // Tiang tumbuh bergelombang dari barat ke timur.
        const delay = ((lng - 115) / 3) * 0.45;
        m.setFeatureState({ source: "tiang", id }, { height: COLUMN_HEIGHT * easeOut(clamp((columns - delay) / 0.55)) });
      });
      areas.features.forEach(({ id }, index) => {
        m.setFeatureState({ source: "wilayah", id: id! }, { height: slabHeight(index) * easeOut(slabs) });
      });
    };

    const labels =
      step === 3
        ? areas.features.map(({ properties: { name } }, index) => {
            const element = document.createElement("div");
            element.className = "border border-foreground bg-card px-1 py-0.5 text-center font-sans text-[10px] leading-tight text-foreground sm:px-2 sm:py-1 sm:text-xs";
            const value = document.createElement("strong");
            value.className = "block font-display text-sm tabular-nums sm:text-base";
            value.textContent = String(totals[index]);
            element.append(name, value);
            const target = camera(m, 3);
            const metresPerPixel = (40_075_017 * Math.cos((PROVINCE[1] * Math.PI) / 180)) / (512 * 2 ** target.zoom!);
            const rise = (slabHeight(index) / metresPerPixel) * Math.sin((target.pitch! * Math.PI) / 180);
            return new maplibregl.Marker({ element, offset: [0, -rise] }).setLngLat(LABEL_AT[name]).addTo(m);
          })
        : [];
    if (step === 1) {
      const element = document.createElement("div");
      // Diputar di elemen dalam; MapLibre memakai transform elemen luar untuk posisinya.
      const pin = document.createElement("div");
      pin.className = "size-6 rotate-45 border-4 border-background bg-primary outline-2 outline-primary";
      element.append(pin);
      labels.push(new maplibregl.Marker({ element }).setLngLat([points[0][0], points[0][1]]).addTo(m));
    }

    let frame = 0;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const started = performance.now();
    const wait = step === 3 ? 1400 : 300;
    const tick = (now: number) => {
      const progress = still ? 1 : clamp((now - started - wait) / 1800);
      height.current = {
        columns: from.columns + (to.columns - from.columns) * progress,
        slabs: from.slabs + (to.slabs - from.slabs) * progress,
      };
      draw();
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      labels.forEach((label) => label.remove());
    };
  }, [loaded, palette, step, decisions]);

  return <div ref={container} className="absolute! inset-0" />;
}
