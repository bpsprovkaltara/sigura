import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (session.user.role !== "ADMIN" && session.user.role !== "SUPERVISOR") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const businesses = await prisma.business.findMany({
      include: {
        user: {
          select: {
            name: true,
            email: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    // Create CSV
    const headers = [
      "ID",
      "Nama Usaha",
      "Nama Pemilik",
      "Alamat",
      "Kategori",
      "KBLI",
      "Status",
      "Latitude",
      "Longitude",
      "Akurasi (m)",
      "Kode SLS",
      "Petugas",
      "Email Petugas",
      "Tanggal Input",
      "Tanggal Sync",
    ];

    const rows = businesses.map((business) => [
      business.id,
      business.name,
      business.ownerName,
      business.address,
      business.category,
      business.kbli,
      business.status,
      business.latitude,
      business.longitude,
      business.accuracy,
      business.slsCode || "",
      business.user.name,
      business.user.email,
      business.createdAt.toISOString(),
      business.syncedAt?.toISOString() || "",
    ]);

    const csv = [
      headers.join(","),
      ...rows.map((row) =>
        row
          .map((cell) =>
            typeof cell === "string" && cell.includes(",")
              ? `"${cell}"`
              : cell
          )
          .join(",")
      ),
    ].join("\n");

    // Add BOM for Excel UTF-8 support
    const bom = "\uFEFF";
    const csvWithBom = bom + csv;

    return new NextResponse(csvWithBom, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="businesses-export-${
          new Date().toISOString().split("T")[0]
        }.csv"`,
      },
    });
  } catch (error) {
    console.error("Error exporting businesses:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan server" },
      { status: 500 }
    );
  }
}
