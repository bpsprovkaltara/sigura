/**
 * Deteksi wilayah via PostGIS ST_Contains terhadap Area (Wilkerstat versioned).
 * SATU-SATUNYA tempat $queryRaw PostGIS di aplikasi Next.js (modul spatial/
 * per blueprint SIGURA V2) — jangan tambah $queryRaw PostGIS di modul lain.
 */
import { prisma } from "@/lib/prisma";

export interface AreaHit {
  areaCode: string;
  areaName: string;
  versionCode: string;
}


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
