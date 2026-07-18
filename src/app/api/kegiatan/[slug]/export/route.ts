import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { listSubmissionsForExport } from "@/modules/submissions/queries";
import { submissionsToCsv, submissionsToGeoJson } from "@/modules/submissions/export";

export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Tidak diizinkan" }, { status: 403 });
  }

  const { slug } = await params;
  const project = await prisma.project.findUnique({ where: { slug }, select: { id: true, slug: true } });
  if (!project) return NextResponse.json({ error: "Kegiatan tidak ditemukan" }, { status: 404 });

  const { searchParams } = req.nextUrl;
  const format = searchParams.get("format") === "geojson" ? "geojson" : "csv";
  const rows = await listSubmissionsForExport(project.id, {
    status: searchParams.get("status") || undefined,
    formId: searchParams.get("formId") || undefined,
    search: searchParams.get("q") || undefined,
  });

  if (format === "geojson") {
    return NextResponse.json(submissionsToGeoJson(rows), {
      headers: {
        "Content-Disposition": `attachment; filename="${project.slug}.geojson"`,
      },
    });
  }

  return new NextResponse(submissionsToCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${project.slug}.csv"`,
    },
  });
}
