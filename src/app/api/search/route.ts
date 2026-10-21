import { NextRequest, NextResponse } from "next/server";
import { currentActorOrNull } from "@/application/composition/auth";
import { projects } from "@/application/composition/projects";
import { AppError } from "@/core/errors/app-error";

export type { SearchResult } from "@/core/entities/search";

/** Quick-jump search dipakai command palette Header — proyek + form, admin-only
 *  (nav Kegiatan sendiri role-gated ke ADMIN, jadi hasil pencarian ikut scope yang sama). */
export async function GET(req: NextRequest) {
  try {
    const results = await projects().search(await currentActorOrNull(), req.nextUrl.searchParams.get("q"));
    return NextResponse.json({ results });
  } catch (error) {
    if (error instanceof AppError && error.code === "FORBIDDEN") {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    throw error;
  }
}
