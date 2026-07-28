import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * Daftar wilayah (kode/nama/level/parentCode, tanpa geom) untuk AreaWidget
 * cascading di builder/form. TANPA sesi NextAuth — halaman isian publik anonim
 * butuh route ini (beda dari /api/gis/[...path] yang mewajibkan login).
 *
 * Plain Prisma (bukan $queryRaw) — raw SQL PostGIS hanya boleh di
 * src/modules/spatial/detect-area.ts. Seluruh Kaltara cuma ~3.700 baris,
 * jadi dikirim sekali utuh dan disaring di memori oleh client (lihat
 * src/modules/forms/areas.ts).
 */
export async function GET() {
  const activeVersion = await prisma.wilkerstatVersion.findFirst({
    where: { status: "ACTIVE" },
    select: { code: true },
  });
  if (!activeVersion) {
    return NextResponse.json({ versionCode: null, areas: [] });
  }

  // Tidak ada filter level: Area hanya berisi hierarki operasional
  // PROVINSI→SUB_SLS. Blok Sensus tinggal di registry master, bukan di sini.
  const areas = await prisma.area.findMany({
    where: { version: { code: activeVersion.code } },
    select: { code: true, name: true, level: true, parentCode: true },
  });

  return NextResponse.json({ versionCode: activeVersion.code, areas });
}
