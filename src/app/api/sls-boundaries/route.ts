import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { MOCK_SLS_BOUNDARIES } from "@/lib/mock-data";

const isDemoMode = process.env.DEMO_MODE === "true";

export async function GET(req: NextRequest) {
  try {
    // NOTE: Authentication removed - SLS boundaries are public data
    // Anyone can view the polygon boundaries on the map
    // const session = await getServerSession(authOptions);
    // if (!session) {
    //   return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    // }

    // Demo mode - return mock boundaries
    if (isDemoMode) {
      return NextResponse.json(MOCK_SLS_BOUNDARIES);
    }

    // Production mode - use database
    const { prisma } = await import("@/lib/prisma");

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

    // Convert to GeoJSON FeatureCollection
    const featureCollection = {
      type: "FeatureCollection",
      features: boundaries.map((boundary) => ({
        type: "Feature",
        properties: {
          slsCode: boundary.slsCode,
          slsName: boundary.slsName,
          desa: boundary.desa,
          kecamatan: boundary.kecamatan,
          kabupaten: boundary.kabupaten,
          provinsi: boundary.provinsi,
        },
        geometry: boundary.geojson,
      })),
    };

    return NextResponse.json(featureCollection);
  } catch (error) {
    console.error("Error fetching SLS boundaries:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan server" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { slsCode, slsName, desa, kecamatan, kabupaten, provinsi, geojson } = body;

    if (!slsCode || !slsName || !geojson) {
      return NextResponse.json(
        { error: "Data tidak lengkap" },
        { status: 400 }
      );
    }

    const { prisma } = await import("@/lib/prisma");

    const boundary = await prisma.sLSBoundary.upsert({
      where: { slsCode },
      update: {
        slsName,
        desa,
        kecamatan,
        kabupaten,
        provinsi,
        geojson,
      },
      create: {
        slsCode,
        slsName,
        desa: desa || "",
        kecamatan,
        kabupaten,
        provinsi: provinsi || "Kalimantan Utara",
        geojson,
      },
    });

    return NextResponse.json(boundary, { status: 201 });
  } catch (error) {
    console.error("Error creating SLS boundary:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan server" },
      { status: 500 }
    );
  }
}
