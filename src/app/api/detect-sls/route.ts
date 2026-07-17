import { NextRequest, NextResponse } from "next/server";
import { detectAreaWithFallback } from "@/modules/spatial";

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

    console.log(`Checking point [${lng}, ${lat}] via PostGIS Area (fallback Turf/SLSBoundary)`);

    const hit = await detectAreaWithFallback(lat, lng);

    if (hit) {
      console.log(`Point found in SLS: ${hit.areaCode} - ${hit.areaName}`);
      return NextResponse.json({
        found: true,
        sls: {
          slsCode: hit.areaCode,
          slsName: hit.areaName,
          desa: hit.desa,
          kecamatan: hit.kecamatan,
          kabupaten: hit.kabupaten,
          provinsi: hit.provinsi,
        },
        wilkerstatVersionCode: hit.wilkerstatVersionCode,
      });
    }

    console.log("Point not found in any SLS");
    return NextResponse.json({
      found: false,
      message: "Koordinat tidak berada dalam wilayah SLS yang terdaftar",
      wilkerstatVersionCode: null,
    });
  } catch (error) {
    console.error("Error detecting SLS:", error);
    return NextResponse.json(
      { error: "Failed to detect SLS", details: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}
