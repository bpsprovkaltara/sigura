/**
 * Fallback deteksi wilayah pakai Turf.js point-in-polygon terhadap SLSBoundary
 * (skema lama). Diekstrak dari src/app/api/detect-sls/route.ts supaya logic
 * lama tidak diduplikasi — dipanggil oleh detectAreaWithFallback saat versi
 * wilkerstat ACTIVE (PostGIS) belum ada atau tidak menemukan wilayah.
 */
import { prisma } from "@/lib/prisma";
import * as turf from "@turf/turf";
import type { Polygon, MultiPolygon } from "geojson";

export interface SlsBoundaryHit {
  slsCode: string;
  slsName: string;
  desa: string;
  kecamatan: string;
  kabupaten: string;
  provinsi: string;
}

export async function detectSlsViaTurf(lat: number, lng: number): Promise<SlsBoundaryHit | null> {
  const point = turf.point([lng, lat]);

  const boundaries = await prisma.sLSBoundary.findMany({
    select: {
      slsCode: true,
      slsName: true,
      desa: true,
      kecamatan: true,
      kabupaten: true,
      provinsi: true,
      geojson: true,
    },
  });

  for (const boundary of boundaries) {
    try {
      const isInside = turf.booleanPointInPolygon(
        point,
        boundary.geojson as unknown as Polygon | MultiPolygon
      );
      if (isInside) {
        return {
          slsCode: boundary.slsCode,
          slsName: boundary.slsName,
          desa: boundary.desa,
          kecamatan: boundary.kecamatan,
          kabupaten: boundary.kabupaten,
          provinsi: boundary.provinsi,
        };
      }
    } catch (err) {
      // Skip invalid geometries — sama seperti perilaku lama.
      console.warn(`Error checking boundary ${boundary.slsCode}:`, err);
      continue;
    }
  }
  return null;
}
