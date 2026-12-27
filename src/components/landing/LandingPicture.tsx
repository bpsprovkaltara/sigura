"use client";

import { useTheme } from "next-themes";
import { mapPalette } from "@/components/patterns/map-style";
import { cn } from "@/lib/utils";
import {
  COLUMN_HEIGHT,
  LABEL_AT,
  LABEL_CLASS,
  LABEL_VALUE_CLASS,
  PIN_CLASS,
  PROVINCE,
  PROVINCE_SPAN,
  TARAKAN,
  areas,
  points,
  statusColor,
  summarize,
  type LandingMapProps,
} from "./landing-data";

type Point = readonly number[];

/** Kamera tiap bagian, meniru LandingMap; `span` adalah derajat yang muat di gambar. */
const SCENES = [
  { center: PROVINCE, span: PROVINCE_SPAN, pitch: 52, bearing: -18 },
  // Tegak lurus: bila miring, daratan di belakang kamera ikut tergambar terbalik.
  { center: [points[0][0], points[0][1]], span: 0.12, pitch: 0, bearing: 28 },
  { center: TARAKAN, span: 0.21, pitch: 0, bearing: 0 },
  { center: PROVINCE, span: PROVINCE_SPAN, pitch: 45, bearing: 12 },
];
const METRES_PER_DEGREE = 111_320;
const rad = (degrees: number) => (degrees * Math.PI) / 180;

/** Proyeksi perspektif ke kotak 100 x 100 dengan pusat 0,0. */
function projector({ center, span, pitch, bearing }: (typeof SCENES)[number]) {
  const [cos, sin, flat, tall] = [Math.cos(rad(bearing)), Math.sin(rad(bearing)), Math.cos(rad(pitch)), Math.sin(rad(pitch))];
  return (point: Point, metres = 0): [number, number] => {
    const [x, y, up] = [(point[0] - center[0]) / span, (point[1] - center[1]) / span, metres / METRES_PER_DEGREE / span];
    const away = x * sin + y * cos;
    const scale = 150 / (1.5 + away * tall - up * flat);
    return [+((x * cos - y * sin) * scale).toFixed(2), +(-(away * flat + up * tall) * scale).toFixed(2)];
  };
}

/** Peta latar tanpa WebGL: adegan yang sama dengan LandingMap, digambar sebagai SVG diam. */
export default function LandingPicture({ step, decisions }: LandingMapProps) {
  const palette = mapPalette(useTheme().resolvedTheme === "dark");
  const color = statusColor(palette);
  const project = projector(SCENES[step]);
  const summary = summarize(decisions);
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
    .map(({ properties: { name }, geometry }, index) => ({ name, rings: geometry.coordinates.flat() as Point[][], ...summary[index] }))
    // Yang jauh digambar dulu.
    .sort((a, b) => project(LABEL_AT[a.name])[1] - project(LABEL_AT[b.name])[1]);

  return (
    <div className="absolute inset-0" style={{ background: step === 1 || step === 2 ? palette.water : palette.land }}>
      <div
        key={step}
        className={cn(
          "absolute left-1/2 size-[min(92vw,50dvh)] -translate-1/2 animate-in fade-in duration-500 motion-reduce:animate-none lg:top-1/2 lg:left-[70%] lg:size-[min(56vw,calc(100dvh-4rem))]",
          step === 0 ? "top-[73%]" : "top-[27%]",
        )}
      >
        <svg viewBox="-50 -50 100 100" className="size-full overflow-visible" aria-hidden="true">
          {shapes.map(({ name, rings, height, shade }) =>
            step === 3 ? (
              <g key={name} fill={shade} stroke={shade} strokeWidth={0.1}>
                <path d={walls(rings, height)} className="brightness-80" />
                <path d={outline(rings, height)} />
              </g>
            ) : (
              <path key={name} d={outline(rings)} fill={palette.area} stroke={palette.outline} strokeWidth={0.15} />
            ),
          )}
          {step === 0 &&
            points.map((point, id) => {
              const [[x1, y1], [x2, y2]] = [project([point[0], point[1]]), project([point[0], point[1]], COLUMN_HEIGHT)];
              return <line key={id} {...{ x1, y1, x2, y2 }} stroke={palette.status.approved} strokeWidth={0.9} />;
            })}
          {step === 2 &&
            points.map((point, id) => {
              const [cx, cy] = project([point[0], point[1]]);
              return <circle key={id} {...{ cx, cy }} r={1.2} fill={color[decisions[id] ?? point[3]]} stroke={palette.ring} strokeWidth={0.3} />;
            })}
        </svg>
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
