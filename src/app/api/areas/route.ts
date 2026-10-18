import { NextResponse } from "next/server";
import { areas } from "@/application/composition/areas";

/**
 * Daftar wilayah operasional versi ACTIVE, tanpa geometri, untuk AreaWidget.
 * Tanpa sesi NextAuth: halaman isian publik anonim memakai route ini.
 */
export async function GET() {
  return NextResponse.json(await areas().activeSnapshot());
}
