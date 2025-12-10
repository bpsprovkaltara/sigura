# Quick Setup: SLS Auto-Detection

Panduan cepat untuk implement fitur auto-detect SLS dalam 30 menit.

## 🚀 Quick Start (4 Langkah)

### Langkah 1: Install Dependencies (2 menit)

```bash
npm install @turf/turf
npm install --save-dev @types/turf
```

### Langkah 2: Create API Endpoints (5 menit)

#### A. Get SLS Boundaries

Create: `src/app/api/sls-boundaries/route.ts`

```typescript
import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function GET() {
  try {
    const boundaries = await prisma.sLSBoundary.findMany();

    const featureCollection = {
      type: "FeatureCollection",
      features: boundaries.map((b) => ({
        type: "Feature",
        properties: {
          slsCode: b.slsCode,
          slsName: b.slsName,
          kecamatan: b.kecamatan,
          kabupaten: b.kabupaten,
        },
        geometry: b.geojson,
      })),
    };

    return NextResponse.json(featureCollection);
  } catch (error) {
    return NextResponse.json({ error: "Failed to load" }, { status: 500 });
  }
}
```

#### B. Detect SLS from Coordinates

Create: `src/app/api/detect-sls/route.ts`

```typescript
import { NextRequest, NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import * as turf from "@turf/turf";

const prisma = new PrismaClient();

export async function POST(request: NextRequest) {
  try {
    const { latitude, longitude } = await request.json();

    if (!latitude || !longitude) {
      return NextResponse.json({ error: "Invalid coords" }, { status: 400 });
    }

    const point = turf.point([longitude, latitude]);
    const boundaries = await prisma.sLSBoundary.findMany();

    for (const boundary of boundaries) {
      const isInside = turf.booleanPointInPolygon(
        point,
        boundary.geojson as any
      );

      if (isInside) {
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
    }

    return NextResponse.json({ found: false });
  } catch (error) {
    return NextResponse.json({ error: "Failed to detect" }, { status: 500 });
  }
}
```

### Langkah 3: Create Hook (3 menit)

Create: `src/hooks/useSLSDetection.ts`

```typescript
import { useState, useEffect } from "react";

interface SLSInfo {
  slsCode: string;
  slsName: string;
  kecamatan: string;
  kabupaten: string;
  provinsi: string;
}

export function useSLSDetection(lat: number | null, lng: number | null) {
  const [slsInfo, setSlsInfo] = useState<SLSInfo | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!lat || !lng) return;

    const detect = async () => {
      setLoading(true);
      try {
        const res = await fetch("/api/detect-sls", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ latitude: lat, longitude: lng }),
        });
        const data = await res.json();
        setSlsInfo(data.found ? data.sls : null);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    const timer = setTimeout(detect, 500);
    return () => clearTimeout(timer);
  }, [lat, lng]);

  return { slsInfo, loading };
}
```

### Langkah 4: Update BusinessForm (10 menit)

Edit: `src/components/forms/BusinessForm.tsx`

**Tambahkan import:**
```typescript
import { useSLSDetection } from "@/hooks/useSLSDetection";
import { CheckCircle2, Loader2 } from "lucide-react";
```

**Tambahkan di dalam component:**
```typescript
export function BusinessForm({ open, onOpenChange, photoData }: BusinessFormProps) {
  const { currentLocation, currentAccuracy, addBusiness } = useMapStore();

  // ✅ Add this
  const { slsInfo, loading: slsLoading } = useSLSDetection(
    currentLocation?.lat ?? null,
    currentLocation?.lng ?? null
  );

  // ... existing code ...

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    if (!currentLocation) {
      alert("Lokasi tidak tersedia");
      return;
    }

    const business = {
      ...values,
      latitude: currentLocation.lat,
      longitude: currentLocation.lng,
      accuracy: currentAccuracy || 0,
      photo: photoData,
      slsCode: slsInfo?.slsCode, // ✅ Add this - auto-populate SLS
      createdAt: new Date(),
      isSynced: false,
    };

    // ... rest of code ...
  };
```

**Tambahkan SLS info display di UI (setelah foto preview):**
```typescript
{/* After the photo div */}
{currentLocation && slsInfo && (
  <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
    <div className="flex items-center gap-2 mb-2">
      <CheckCircle2 className="h-4 w-4 text-green-600" />
      <span className="text-sm font-semibold text-green-900">
        Wilayah SLS Terdeteksi
      </span>
    </div>
    <div className="text-xs text-green-800 space-y-1">
      <div><strong>Kode:</strong> {slsInfo.slsCode}</div>
      <div><strong>Nama:</strong> {slsInfo.slsName}</div>
      <div><strong>Kecamatan:</strong> {slsInfo.kecamatan}</div>
      <div><strong>Kabupaten:</strong> {slsInfo.kabupaten}</div>
    </div>
  </div>
)}

{slsLoading && (
  <div className="flex items-center gap-2 p-3 bg-blue-50 border border-blue-200 rounded-lg">
    <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
    <span className="text-sm text-blue-800">Mendeteksi wilayah SLS...</span>
  </div>
)}
```

## 🗄️ Import Sample SLS Data

### Persiapan Data

Buat file: `data/sample-sls.json`

```json
[
  {
    "slsCode": "6503011001",
    "slsName": "Tanjung Selor Hilir",
    "kecamatan": "Tanjung Selor",
    "kabupaten": "Bulungan",
    "provinsi": "Kalimantan Utara",
    "geojson": {
      "type": "Polygon",
      "coordinates": [
        [
          [117.3625, 2.8350],
          [117.3650, 2.8350],
          [117.3650, 2.8325],
          [117.3625, 2.8325],
          [117.3625, 2.8350]
        ]
      ]
    }
  },
  {
    "slsCode": "6503011002",
    "slsName": "Tanjung Selor Hulu",
    "kecamatan": "Tanjung Selor",
    "kabupaten": "Bulungan",
    "provinsi": "Kalimantan Utara",
    "geojson": {
      "type": "Polygon",
      "coordinates": [
        [
          [117.3650, 2.8350],
          [117.3675, 2.8350],
          [117.3675, 2.8325],
          [117.3650, 2.8325],
          [117.3650, 2.8350]
        ]
      ]
    }
  }
]
```

### Import Script

Create: `scripts/import-sls.ts`

```typescript
import { PrismaClient } from "@prisma/client";
import * as fs from "fs";

const prisma = new PrismaClient();

async function main() {
  const data = JSON.parse(fs.readFileSync("data/sample-sls.json", "utf-8"));

  console.log(`Importing ${data.length} SLS boundaries...`);

  for (const sls of data) {
    await prisma.sLSBoundary.upsert({
      where: { slsCode: sls.slsCode },
      update: {
        slsName: sls.slsName,
        kecamatan: sls.kecamatan,
        kabupaten: sls.kabupaten,
        provinsi: sls.provinsi,
        geojson: sls.geojson,
      },
      create: {
        slsCode: sls.slsCode,
        slsName: sls.slsName,
        kecamatan: sls.kecamatan,
        kabupaten: sls.kabupaten,
        provinsi: sls.provinsi,
        geojson: sls.geojson,
      },
    });

    console.log(`✓ ${sls.slsCode} - ${sls.slsName}`);
  }

  console.log("Done!");
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    prisma.$disconnect();
    process.exit(1);
  });
```

### Run Import

```bash
# Create data directory
mkdir -p data

# Create sample data file (or use your actual SLS GeoJSON)
# ... paste sample-sls.json content ...

# Run database migration (if not yet done)
npm run db:push

# Run import
tsx scripts/import-sls.ts
```

## 🧪 Testing

### Test 1: Manual API Test

```bash
# Test get boundaries
curl http://localhost:3000/api/sls-boundaries

# Test detect SLS (inside)
curl -X POST http://localhost:3000/api/detect-sls \
  -H "Content-Type: application/json" \
  -d '{"latitude": 2.8337, "longitude": 117.3637}'

# Expected response:
# {
#   "found": true,
#   "sls": {
#     "slsCode": "6503011001",
#     "slsName": "Tanjung Selor Hilir",
#     ...
#   }
# }

# Test detect SLS (outside)
curl -X POST http://localhost:3000/api/detect-sls \
  -H "Content-Type: application/json" \
  -d '{"latitude": 0.0, "longitude": 0.0}'

# Expected response:
# { "found": false }
```

### Test 2: UI Test

1. Buka aplikasi di browser
2. Login sebagai enumerator
3. Klik tombol kamera untuk geotagging
4. Allow location permission
5. Pastikan lokasi Anda di dalam wilayah SLS sample (atau fake GPS)
6. Lihat badge "Wilayah SLS Terdeteksi" muncul
7. Submit form
8. Check database: `slsCode` harus terisi otomatis

### Test 3: Edge Cases

- **Test di batas polygon:** Koordinat tepat di edge polygon
- **Test di luar semua SLS:** Koordinat di tengah laut
- **Test tanpa GPS:** Location permission ditolak
- **Test offline:** Disconnect internet (akan gagal jika belum implement offline mode)

## 📊 Verify Data di Database

```sql
-- Check if SLS imported
SELECT COUNT(*) FROM "SLSBoundary";

-- Check businesses with SLS code
SELECT
  b.name,
  b.latitude,
  b.longitude,
  b.slsCode,
  s.slsName,
  s.kecamatan
FROM "Business" b
LEFT JOIN "SLSBoundary" s ON b.slsCode = s.slsCode
ORDER BY b.createdAt DESC
LIMIT 10;

-- SLS coverage report
SELECT
  s.slsCode,
  s.slsName,
  COUNT(b.id) as business_count
FROM "SLSBoundary" s
LEFT JOIN "Business" b ON s.slsCode = b.slsCode
GROUP BY s.slsCode, s.slsName
ORDER BY business_count DESC;
```

## 🎯 Next Steps

Setelah basic implementation, consider:

1. **Offline Support** - Store SLS boundaries di IndexedDB
2. **Performance** - Implement spatial indexing untuk banyak SLS
3. **Visual Feedback** - Highlight detected SLS di map
4. **Manual Override** - Allow petugas untuk manual select SLS
5. **Validation** - Prevent save jika koordinat di luar semua SLS
6. **Analytics** - Dashboard coverage per SLS

Lihat `SLS_IMPLEMENTATION_GUIDE.md` untuk implementasi advanced.

## 🆘 Troubleshooting

### Error: "Module not found: @turf/turf"
```bash
npm install @turf/turf --save
```

### Error: "PrismaClient not found"
```typescript
// Create src/lib/prisma.ts
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: ["query", "error", "warn"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
```

### SLS not detected even though coordinates inside

**Check:**
1. GeoJSON format correct (Polygon, not MultiPolygon)
2. Coordinates order: [longitude, latitude] (not lat, lng!)
3. Polygon winding order (use `turf.rewind` if needed)
4. Database actually has data (`SELECT * FROM "SLSBoundary"`)

### Performance slow with many SLS

**Solutions:**
1. Add bounding box pre-filter
2. Limit query to specific kabupaten/kecamatan
3. Use PostGIS for server-side spatial operations
4. Cache boundaries in memory

---

**Total Setup Time: ~30 minutes**

Questions? Check `SLS_IMPLEMENTATION_GUIDE.md` for detailed documentation.
