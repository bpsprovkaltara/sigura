import { PrismaClient } from "@prisma/client";
import * as fs from "fs";
import * as path from "path";

const prisma = new PrismaClient();

async function main() {
  try {
    // Read GeoJSON file
    const geojsonPath = path.join(process.cwd(), "data", "final_provbysls_20241.geojson");

    console.log(`Reading GeoJSON file: ${geojsonPath}`);

    if (!fs.existsSync(geojsonPath)) {
      throw new Error(`File not found: ${geojsonPath}`);
    }

    const geojsonContent = fs.readFileSync(geojsonPath, "utf-8");
    const geojsonData = JSON.parse(geojsonContent);

    if (!geojsonData.features || !Array.isArray(geojsonData.features)) {
      throw new Error("Invalid GeoJSON format: features array not found");
    }

    console.log(`Found ${geojsonData.features.length} SLS features to import`);
    console.log("\nStarting import...\n");

    let successCount = 0;
    let errorCount = 0;
    let skipCount = 0;

    for (let i = 0; i < geojsonData.features.length; i++) {
      const feature = geojsonData.features[i];
      const props = feature.properties;
      const geometry = feature.geometry;

      // Extract properties
      const slsCode = props.idsls; // Using idsls as unique identifier
      const slsName = props.nmsls || "Unknown";
      const desa = props.nmdesa || "";
      const kecamatan = props.nmkec || "";
      const kabupaten = props.nmkab || "";
      const provinsi = props.nmprov || "Kalimantan Utara";

      if (!slsCode) {
        console.warn(`⚠️  Skipping feature ${i + 1}: Missing slsCode`);
        skipCount++;
        continue;
      }

      try {
        // Upsert to database
        await prisma.sLSBoundary.upsert({
          where: { slsCode },
          update: {
            slsName,
            desa,
            kecamatan,
            kabupaten,
            provinsi,
            geojson: geometry as any,
          },
          create: {
            slsCode,
            slsName,
            desa,
            kecamatan,
            kabupaten,
            provinsi,
            geojson: geometry as any,
          },
        });

        successCount++;

        // Progress indicator every 100 records
        if ((i + 1) % 100 === 0) {
          console.log(`Progress: ${i + 1}/${geojsonData.features.length} (${Math.round(((i + 1) / geojsonData.features.length) * 100)}%)`);
        }
      } catch (error) {
        console.error(`❌ Error importing SLS ${slsCode}:`, error);
        errorCount++;
      }
    }

    console.log("\n" + "=".repeat(60));
    console.log("Import Summary:");
    console.log("=".repeat(60));
    console.log(`✅ Successfully imported: ${successCount}`);
    console.log(`❌ Failed: ${errorCount}`);
    console.log(`⚠️  Skipped: ${skipCount}`);
    console.log(`📊 Total: ${geojsonData.features.length}`);
    console.log("=".repeat(60));

    // Verify import
    const count = await prisma.sLSBoundary.count();
    console.log(`\n✓ Total SLS boundaries in database: ${count}`);

    // Show sample records
    console.log("\nSample records:");
    const samples = await prisma.sLSBoundary.findMany({
      take: 5,
      select: {
        slsCode: true,
        slsName: true,
        desa: true,
        kecamatan: true,
        kabupaten: true,
      },
    });

    samples.forEach((record, idx) => {
      console.log(`  ${idx + 1}. ${record.slsCode} - ${record.slsName} (Desa ${record.desa}, ${record.kecamatan}, ${record.kabupaten})`);
    });

    console.log("\n✨ Import completed successfully!");
  } catch (error) {
    console.error("\n❌ Import failed:", error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main()
  .catch((error) => {
    console.error("Fatal error:", error);
    process.exit(1);
  });
