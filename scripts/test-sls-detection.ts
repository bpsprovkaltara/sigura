import { PrismaClient } from "@prisma/client";
import * as turf from "@turf/turf";

const prisma = new PrismaClient();

async function testSLSDetection() {
  try {
    console.log("🔍 Testing SLS Detection...\n");

    // Test coordinates (sample location in Kalimantan Utara)
    // Example: around Tanjung Selor area
    const testCoordinates = [
      { lat: 2.8374, lng: 117.3645, name: "Tanjung Selor (approx)" },
      { lat: 3.3246, lng: 116.8256, name: "Tarakan (approx)" },
      { lat: 2.0500, lng: 116.8900, name: "Malinau (approx)" },
    ];

    for (const coord of testCoordinates) {
      console.log(`📍 Testing: ${coord.name}`);
      console.log(`   Coordinates: ${coord.lat}, ${coord.lng}`);

      const point = turf.point([coord.lng, coord.lat]);

      // Fetch all boundaries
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

      let found = false;
      for (const boundary of boundaries) {
        try {
          const isInside = turf.booleanPointInPolygon(point, boundary.geojson as any);
          if (isInside) {
            console.log(`   ✅ FOUND:`);
            console.log(`      SLS Code: ${boundary.slsCode}`);
            console.log(`      SLS Name: ${boundary.slsName}`);
            console.log(`      Kecamatan: ${boundary.kecamatan}`);
            console.log(`      Kabupaten: ${boundary.kabupaten}`);
            console.log(`      Provinsi: ${boundary.provinsi}`);
            found = true;
            break;
          }
        } catch (err) {
          // Skip invalid geometries
          continue;
        }
      }

      if (!found) {
        console.log(`   ❌ Not found in any SLS boundary`);
      }

      console.log("");
    }

    // Statistics
    const totalSLS = await prisma.sLSBoundary.count();
    const kabupatenList = await prisma.sLSBoundary.groupBy({
      by: ["kabupaten"],
      _count: {
        kabupaten: true,
      },
    });

    console.log("📊 SLS Statistics:");
    console.log(`   Total SLS: ${totalSLS}`);
    console.log(`   Kabupaten/Kota:`);
    kabupatenList.forEach((kab) => {
      console.log(`      - ${kab.kabupaten}: ${kab._count.kabupaten} SLS`);
    });

    console.log("\n✅ SLS Detection test completed!");
  } catch (error) {
    console.error("\n❌ Test failed:", error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

testSLSDetection();
