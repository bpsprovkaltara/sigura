"use client";

import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { mapPalette } from "@/components/patterns/map-style";
import { cn } from "@/lib/utils";
import {
  GROWTH_DURATION,
  LABEL_AT,
  LABEL_CLASS,
  LABEL_VALUE_CLASS,
  PIN_CLASS,
  PROVINCE,
  PROVINCE_SPAN,
  TARAKAN,
  areas,
  clamp,
  columnHeight,
  easeOut,
  growthDelay,
  points,
  statusColor,
  summarize,
  type LandingMapProps,
} from "./landing-data";

type Point = readonly number[];

interface View {
  center: Point;
  /** Derajat yang muat di gambar. */
  span: number;
  pitch: number;
  bearing: number;
  /** Pertumbuhan tiang dan balok, 0 sampai 1. */
  columns: number;
  slabs: number;
}

/** Kamera tiap bagian, meniru LandingMap. */
const SCENES: View[] = [
  { center: PROVINCE, span: PROVINCE_SPAN, pitch: 52, bearing: -18, columns: 1, slabs: 0 },
  { center: [points[0][0], points[0][1]], span: 0.12, pitch: 0, bearing: 28, columns: 0, slabs: 0 },
  { center: TARAKAN, span: 0.21, pitch: 0, bearing: 0, columns: 0, slabs: 0 },
  { center: PROVINCE, span: PROVINCE_SPAN, pitch: 45, bearing: 12, columns: 0, slabs: 1 },
];
const OPENING: View = { center: PROVINCE, span: 5, pitch: 0, bearing: 0, columns: 0, slabs: 0 };
const TRAVEL_DURATION = 2400;

const mix = (from: number, to: number, t: number) => from + (to - from) * t;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

function between(from: View, to: View, travel: number, growth: number): View {
  const span = from.span * (to.span / from.span) ** travel;
  // Pusat mengikuti bentangan, supaya tujuan tidak keluar dari bingkai saat kamera mendekat.
  const pan = Math.abs(to.span - from.span) < 1e-6 ? travel : (span - from.span) / (to.span - from.span);
  return {
    center: [mix(from.center[0], to.center[0], pan), mix(from.center[1], to.center[1], pan)],
    span,
    pitch: mix(from.pitch, to.pitch, travel),
    bearing: mix(from.bearing, to.bearing, travel),
    columns: mix(from.columns, to.columns, growth),
    slabs: mix(from.slabs, to.slabs, growth),
  };
}

const METRES_PER_DEGREE = 111_320;
const rad = (degrees: number) => (degrees * Math.PI) / 180;

/** Proyeksi perspektif ke kotak 100 x 100 dengan pusat 0,0. */
function projector({ center, span, pitch, bearing }: View) {
  const [cos, sin] = [Math.cos(rad(bearing)), Math.sin(rad(bearing))];
  // Kamera menegak saat mendekat; bila tidak, daratan di belakangnya ikut tergambar terbalik.
  const tall = Math.min(Math.sin(rad(pitch)), span * 0.3);
  const flat = Math.sqrt(1 - tall ** 2);
  return (point: Point, metres = 0): [number, number] => {
    const [x, y] = [(point[0] - center[0]) / span, (point[1] - center[1]) / span];
    // Dibatasi supaya tiang dan balok tidak menembus kamera saat mendekat.
    const up = Math.min(0.3, metres / METRES_PER_DEGREE / span);
    const away = x * sin + y * cos;
    const scale = 150 / (1.5 + away * tall - up * flat);
    return [+((x * cos - y * sin) * scale).toFixed(2), +(-(away * flat + up * tall) * scale).toFixed(2)];
  };
}

/** Peta latar tanpa WebGL: adegan yang sama dengan LandingMap, digambar dan digerakkan sebagai SVG. */
export default function LandingPicture({ step, decisions }: LandingMapProps) {
  const palette = mapPalette(useTheme().resolvedTheme === "dark");
  const color = statusColor(palette);
  const [view, setView] = useState(OPENING);
  // Keadaan terakhir disimpan supaya gerak berikutnya mulai dari sana.
  const latest = useRef(OPENING);

  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const from = latest.current;
    const first = from === OPENING;
    const ease = first ? easeOut : easeInOut;
    const started = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const travel = still ? 1 : clamp((now - started) / TRAVEL_DURATION);
      const growth = still ? 1 : clamp((now - started - growthDelay(step, first)) / GROWTH_DURATION);
      latest.current = between(from, SCENES[step], ease(travel), growth);
      setView(latest.current);
      if (travel < 1 || growth < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [step]);

  const project = projector(view);
  const summary = summarize(decisions).map((area) => ({ ...area, height: area.height * easeOut(view.slabs) }));
  // Titik yang jatuh di piksel yang sama dilewati supaya geraknya ringan.
  const thin = (ring: Point[]) => {
    let last = [Infinity, Infinity];
    return ring.filter((point, i) => {
      const here = project(point);
      const keep = i === ring.length - 1 || Math.hypot(here[0] - last[0], here[1] - last[1]) > 0.1;
      if (keep) last = here;
      return keep;
    });
  };
  const outline = (rings: Point[][], metres = 0) =>
    rings.map((ring) => `M${ring.map((point) => project(point, metres).join(" ")).join("L")}Z`).join("");
  // Titik diurutkan dari kiri supaya arah putar semua dinding sama dan tidak saling melubangi.
  const walls = (rings: Point[][], metres: number) =>
    rings
      .flatMap((ring) =>
        ring.slice(1).map((point, i) => {
          const [a, b] = [ring[i], point].sort((p, q) => project(p)[0] - project(q)[0]);
          return `M${[project(a), project(b), project(b, metres), project(a, metres)].map((p) => p.join(" ")).join("L")}Z`;
        }),
      )
      .join("");
  const at = (point: Point, metres = 0) => {
    const [x, y] = project(point, metres);
    return { left: `${50 + x}%`, top: `${50 + y}%` };
  };
  const shapes = areas.features
    .map(({ properties: { name }, geometry }, index) => ({ name, rings: (geometry.coordinates.flat() as Point[][]).map(thin), ...summary[index] }))
    // Yang jauh digambar dulu.
    .sort((a, b) => project(LABEL_AT[a.name])[1] - project(LABEL_AT[b.name])[1]);

  return (
    <div className="absolute inset-0 transition-colors duration-1000" style={{ background: step === 1 || step === 2 ? palette.water : palette.land }}>
      <div
        className={cn(
          "absolute left-1/2 size-[min(92vw,50dvh)] -translate-1/2 transition-[top] duration-[2400ms] ease-in-out motion-reduce:transition-none lg:top-1/2 lg:left-[70%] lg:size-[min(56vw,calc(100dvh-4rem))]",
          step === 0 ? "top-[73%]" : "top-[27%]",
        )}
      >
        <svg viewBox="-50 -50 100 100" className="size-full overflow-visible" aria-hidden="true">
          {shapes.map(({ name, rings, height, shade }) => (
            <g
              key={name}
              className="transition-[fill,stroke] duration-500"
              fill={step === 3 ? shade : palette.area}
              stroke={step === 3 ? shade : palette.outline}
              strokeWidth={0.15}
            >
              {height > 0 && <path d={walls(rings, height)} className="brightness-80" />}
              <path d={outline(rings, height)} />
            </g>
          ))}
          <g className={cn("transition-opacity duration-500", step !== 0 && "opacity-0")}>
            {view.columns > 0 &&
              points.map(([lng, lat], id) => {
                const [[x1, y1], [x2, y2]] = [project([lng, lat]), project([lng, lat], columnHeight(lng, lat, view.columns))];
                return <line key={id} {...{ x1, y1, x2, y2 }} stroke={palette.status.approved} strokeWidth={0.9} />;
              })}
          </g>
          {step === 2 &&
            points.map((point, id) => {
              const [cx, cy] = project([point[0], point[1]]);
              return <circle key={id} {...{ cx, cy }} r={1.2} fill={color[decisions[id] ?? point[3]]} stroke={palette.ring} strokeWidth={0.3} />;
            })}
        </svg>
        {step === 0 && view.columns === 0 && (
          <div className="absolute -translate-1/2" style={at(TARAKAN)}>
            <div className="landing-origin" />
          </div>
        )}
        {step === 1 && (
          <div className="absolute -translate-1/2" style={at([points[0][0], points[0][1]])}>
            <div className={PIN_CLASS} />
          </div>
        )}
        {step === 3 &&
          shapes.map(({ name, total, height }) => (
            <div key={name} className={cn("absolute -translate-1/2", LABEL_CLASS)} style={at(LABEL_AT[name], height)}>
              {name}
              <strong className={LABEL_VALUE_CLASS}>{total}</strong>
            </div>
          ))}
      </div>
      {step === 0 && (
        <p className="absolute right-0 bottom-0 m-0 bg-card/80 px-2 py-1 text-xs">Batas wilayah: BPS, OCHA ROAP (CC BY 3.0 IGO)</p>
      )}
    </div>
  );
}
