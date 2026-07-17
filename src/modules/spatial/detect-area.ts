/**
 * Deteksi wilayah via PostGIS ST_Contains terhadap Area (Wilkerstat versioned).
 * SATU-SATUNYA tempat $queryRaw PostGIS di aplikasi Next.js (modul spatial/
 * per blueprint SIGURA V2) — jangan tambah $queryRaw PostGIS di modul lain.
 */
import { prisma } from "@/lib/prisma";
import { detectSlsViaTurf } from "./turf-fallback";

export interface AreaHit {
  areaCode: string;
  areaName: string;
  versionCode: string;
}

export interface AreaDetectionInfo {
  areaCode: string;
  areaName: string;
  desa: string;
  kecamatan: string;
  kabupaten: string;
  provinsi: string;
  wilkerstatVersionCode: string | null; // null = hasil fallback Turf/SLSBoundary, bukan wilkerstat
}

type ParentLevel = "DESA" | "KECAMATAN" | "KABUPATEN" | "PROVINSI";
const ANCESTOR_LEVELS: { level: ParentLevel; codeLen: number }[] = [
  { level: "DESA", codeLen: 10 },
  { level: "KECAMATAN", codeLen: 7 },
  { level: "KABUPATEN", codeLen: 4 },
  { level: "PROVINSI", codeLen: 2 },
];

/**
 * ST_Contains titik (lat,lng) terhadap Area level SLS dari versi ACTIVE.
 * null bila tidak ada versi ACTIVE, atau titik di luar semua polygon SLS.
 */
export async function detectArea(lat: number, lng: number): Promise<AreaHit | null> {
  const activeVersion = await prisma.wilkerstatVersion.findFirst({
    where: { status: "ACTIVE" },
    select: { id: true, code: true },
  });
  if (!activeVersion) return null;

  const rows = await prisma.$queryRaw<{ code: string; name: string }[]>`
    SELECT code, name
    FROM "Area"
    WHERE "versionId" = ${activeVersion.id}
      AND level = 'SLS'::"AreaLevel"
      AND geom IS NOT NULL
      AND ST_Contains(geom, ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326))
    LIMIT 1`;

  const hit = rows[0];
  if (!hit) return null;

  return { areaCode: hit.code, areaName: hit.name, versionCode: activeVersion.code };
}

/** Nama DESA/KECAMATAN/KABUPATEN/PROVINSI leluhur suatu kode SLS, dalam versi yang sama (bukan spatial — lookup by code). */
async function ancestorNames(slsCode: string, versionCode: string) {
  const codes = ANCESTOR_LEVELS.map((l) => slsCode.slice(0, l.codeLen));
  const areas = await prisma.area.findMany({
    where: { version: { code: versionCode }, code: { in: codes } },
    select: { code: true, name: true },
  });
  const byCode = new Map(areas.map((a) => [a.code, a.name]));
  return {
    desa: byCode.get(codes[0]) ?? "",
    kecamatan: byCode.get(codes[1]) ?? "",
    kabupaten: byCode.get(codes[2]) ?? "",
    provinsi: byCode.get(codes[3]) ?? "",
  };
}

/**
 * detectArea (PostGIS, Area versioned) dengan fallback ke Turf.js/SLSBoundary
 * bila tidak ada versi wilkerstat ACTIVE atau titik di luar semua area SLS
 * versi itu. Dipakai oleh /api/detect-sls.
 */
export async function detectAreaWithFallback(lat: number, lng: number): Promise<AreaDetectionInfo | null> {
  const hit = await detectArea(lat, lng);
  if (hit) {
    const ancestors = await ancestorNames(hit.areaCode, hit.versionCode);
    return {
      areaCode: hit.areaCode,
      areaName: hit.areaName,
      ...ancestors,
      wilkerstatVersionCode: hit.versionCode,
    };
  }

  const turfHit = await detectSlsViaTurf(lat, lng);
  if (!turfHit) return null;

  return {
    areaCode: turfHit.slsCode,
    areaName: turfHit.slsName,
    desa: turfHit.desa,
    kecamatan: turfHit.kecamatan,
    kabupaten: turfHit.kabupaten,
    provinsi: turfHit.provinsi,
    wilkerstatVersionCode: null,
  };
}

/** Area (code, name) yang bbox-nya overlap sebuah viewport peta — dipakai fitur peta nanti. */
export async function bboxAreas(
  versionCode: string,
  bounds: { minLng: number; minLat: number; maxLng: number; maxLat: number },
  level: "PROVINSI" | "KABUPATEN" | "KECAMATAN" | "DESA" | "SLS" = "SLS"
) {
  return prisma.$queryRaw<{ code: string; name: string }[]>`
    SELECT a.code, a.name
    FROM "Area" a
    JOIN "WilkerstatVersion" v ON v.id = a."versionId"
    WHERE v.code = ${versionCode}
      AND a.level = ${level}::"AreaLevel"
      AND a.geom_simplified IS NOT NULL
      AND a.geom_simplified && ST_MakeEnvelope(${bounds.minLng}, ${bounds.minLat}, ${bounds.maxLng}, ${bounds.maxLat}, 4326)`;
}
