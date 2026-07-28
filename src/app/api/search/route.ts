import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export interface SearchResult {
  type: "project" | "form";
  label: string;
  sublabel: string;
  href: string;
}

/** Quick-jump search dipakai command palette Header — proyek + form, admin-only
 *  (nav Kegiatan sendiri role-gated ke ADMIN, jadi hasil pencarian ikut scope yang sama). */
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Tidak diizinkan" }, { status: 403 });
  }

  const q = req.nextUrl.searchParams.get("q")?.trim();
  if (!q || q.length < 2) return NextResponse.json({ results: [] satisfies SearchResult[] });

  const [projects, forms] = await Promise.all([
    prisma.project.findMany({
      where: { name: { contains: q, mode: "insensitive" } },
      select: { name: true, slug: true },
      take: 6,
    }),
    prisma.form.findMany({
      where: { name: { contains: q, mode: "insensitive" } },
      select: { name: true, slug: true, project: { select: { name: true, slug: true } } },
      take: 6,
    }),
  ]);

  const results: SearchResult[] = [
    ...projects.map((p) => ({
      type: "project" as const,
      label: p.name,
      sublabel: "Kegiatan",
      href: `/kegiatan/${p.slug}`,
    })),
    ...forms.map((f) => ({
      type: "form" as const,
      label: f.name,
      sublabel: f.project.name,
      href: `/kegiatan/${f.project.slug}/${f.slug}/builder`,
    })),
  ];

  return NextResponse.json({ results });
}
