import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import * as turf from "@turf/turf";

export async function POST(request: NextRequest) {
  try {
    const { latitude, longitude } = await request.json();
    const lat = Number(latitude);
    const lng = Number(longitude);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return NextResponse.json(
        { error: "Latitude and longitude are required" },
        { status: 400 }
      );
    }

    // Create point from coordinates
    const point = turf.point([lng, lat]);

    // Load all SLS boundaries from database
    const boundaries = await prisma.sLSBoundary.findMany({
      select: {
        slsCode: true,
        slsName: true,
        kecamatan: true,
        kabupaten: true,
        provinsi: true,
        geojson: true,
      },
    });

    console.log(
      `Checking point [${lng}, ${lat}] against ${boundaries.length} SLS boundaries`
    );

    // Find which SLS contains this point
    for (const boundary of boundaries) {
      try {
        // Check if point is inside polygon
        const isInside = turf.booleanPointInPolygon(
          point,
          boundary.geojson as turf.helpers.Feature<turf.helpers.Polygon | turf.helpers.MultiPolygon>
        );

        if (isInside) {
          console.log(`Point found in SLS: ${boundary.slsCode} - ${boundary.slsName}`);

          return NextResponse.json({
            found: true,
            sls: {
              slsCode: boundary.slsCode,
              slsName: boundary.slsName,
              kecamatan: boundary.kecamatan,
              kabupaten: boundary.kabupaten,
              provinsi: boundary.provinsi,
            },
          });
        }
      } catch (err) {
        // Skip invalid geometries
        console.warn(`Error checking boundary ${boundary.slsCode}:`, err);
        continue;
      }
    }

    // Point not in any SLS
    console.log("Point not found in any SLS");
    return NextResponse.json({
      found: false,
      message: "Koordinat tidak berada dalam wilayah SLS yang terdaftar",
    });
  } catch (error) {
    console.error("Error detecting SLS:", error);
    return NextResponse.json(
      { error: "Failed to detect SLS", details: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}
