# Implementasi Auto-Detect SLS dari Geotagging

## 📋 Overview

Proyek ini sudah memiliki infrastruktur lengkap untuk implementasi auto-detect SLS:

1. ✅ Database schema dengan `SLSBoundary` model dan `slsCode` field
2. ✅ Map component dengan layer SLS boundaries
3. ✅ Coordinate capture dari GPS

Yang perlu ditambahkan:
- API endpoint untuk query SLS boundaries
- Point-in-Polygon (PIP) detection logic
- Auto-populate slsCode ke form

## 🏗️ Arsitektur Implementasi

### 1. Data Flow

```
User Geotagging (GPS)
    ↓
Koordinat (lat, lng)
    ↓
Check Point-in-Polygon
    ↓
Query SLS Boundaries dari Database
    ↓
Detect SLS yang mengandung koordinat
    ↓
Auto-populate slsCode + Tampilkan info SLS
    ↓
Save ke Business.slsCode
```

### 2. Technology Stack

- **Frontend**: Turf.js untuk Point-in-Polygon detection
- **Backend**: PostGIS (optional) atau in-memory calculation
- **Storage**: PostgreSQL dengan JSON field untuk GeoJSON

## 🔧 Step-by-Step Implementasi

### Step 1: Install Turf.js untuk Spatial Operations

```bash
npm install @turf/turf
npm install --save-dev @types/turf
```

Turf.js adalah library JavaScript untuk spatial analysis, sangat cocok untuk:
- Point-in-Polygon detection
- Distance calculation
- Polygon operations

### Step 2: Create API Endpoint untuk Load SLS Boundaries

File: `src/app/api/sls-boundaries/route.ts`

```typescript
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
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

    // Convert to GeoJSON FeatureCollection
    const featureCollection = {
      type: "FeatureCollection",
      features: boundaries.map((boundary) => ({
        type: "Feature",
        properties: {
          slsCode: boundary.slsCode,
          slsName: boundary.slsName,
          kecamatan: boundary.kecamatan,
          kabupaten: boundary.kabupaten,
          provinsi: boundary.provinsi,
        },
        geometry: boundary.geojson,
      })),
    };

    return NextResponse.json(featureCollection);
  } catch (error) {
    console.error("Error loading SLS boundaries:", error);
    return NextResponse.json(
      { error: "Failed to load SLS boundaries" },
      { status: 500 }
    );
  }
}
```

### Step 3: Create API Endpoint untuk Detect SLS dari Koordinat

File: `src/app/api/detect-sls/route.ts`

```typescript
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import * as turf from "@turf/turf";

export async function POST(request: NextRequest) {
  try {
    const { latitude, longitude } = await request.json();

    if (!latitude || !longitude) {
      return NextResponse.json(
        { error: "Latitude and longitude are required" },
        { status: 400 }
      );
    }

    // Create point from coordinates
    const point = turf.point([longitude, latitude]);

    // Load all SLS boundaries
    const boundaries = await prisma.sLSBoundary.findMany();

    // Find which SLS contains this point
    for (const boundary of boundaries) {
      const polygon = boundary.geojson as turf.helpers.Geometry;

      // Check if point is inside polygon
      const isInside = turf.booleanPointInPolygon(point, polygon);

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

    // Point not in any SLS
    return NextResponse.json({
      found: false,
      message: "Koordinat tidak berada dalam wilayah SLS yang terdaftar",
    });
  } catch (error) {
    console.error("Error detecting SLS:", error);
    return NextResponse.json(
      { error: "Failed to detect SLS" },
      { status: 500 }
    );
  }
}
```

### Step 4: Create Hook untuk SLS Detection

File: `src/hooks/useSLSDetection.ts`

```typescript
import { useState, useEffect } from "react";

interface SLSInfo {
  slsCode: string;
  slsName: string;
  kecamatan: string;
  kabupaten: string;
  provinsi: string;
}

export function useSLSDetection(
  latitude: number | null,
  longitude: number | null
) {
  const [slsInfo, setSlsInfo] = useState<SLSInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!latitude || !longitude) {
      setSlsInfo(null);
      return;
    }

    const detectSLS = async () => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch("/api/detect-sls", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ latitude, longitude }),
        });

        const data = await response.json();

        if (data.found) {
          setSlsInfo(data.sls);
        } else {
          setSlsInfo(null);
          setError(data.message);
        }
      } catch (err) {
        console.error("Error detecting SLS:", err);
        setError("Gagal mendeteksi wilayah SLS");
        setSlsInfo(null);
      } finally {
        setLoading(false);
      }
    };

    // Debounce to avoid too many requests
    const timer = setTimeout(detectSLS, 500);
    return () => clearTimeout(timer);
  }, [latitude, longitude]);

  return { slsInfo, loading, error };
}
```

### Step 5: Update BusinessForm dengan Auto-Detect SLS

File: `src/components/forms/BusinessForm.tsx`

Tambahkan di bagian import:
```typescript
import { useSLSDetection } from "@/hooks/useSLSDetection";
import { MapPin, Loader2, CheckCircle2 } from "lucide-react";
```

Tambahkan di dalam component:
```typescript
export function BusinessForm({ open, onOpenChange, photoData }: BusinessFormProps) {
  const { currentLocation, currentAccuracy, addBusiness } = useMapStore();

  // Auto-detect SLS based on current location
  const { slsInfo, loading: slsLoading, error: slsError } = useSLSDetection(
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
      slsCode: slsInfo?.slsCode, // ✅ Auto-populate slsCode
      createdAt: new Date(),
      isSynced: false,
    };

    // ... rest of submit logic ...
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="h-[95vh] sm:h-[90vh] overflow-y-auto rounded-t-2xl p-0">
        {/* ... existing header ... */}

        <div className="p-6 space-y-6 pb-24">
          {/* Existing photo preview */}
          <div className="relative rounded-xl overflow-hidden shadow-md group">
            {/* ... existing photo code ... */}

            {/* Add SLS Info Badge */}
            {currentLocation && (
              <div className="absolute bottom-3 left-3 right-3 space-y-2">
                {/* Existing coordinates display */}
                <div className="flex items-center gap-2 text-xs font-medium bg-black/30 backdrop-blur-sm px-2 py-1 rounded-lg border border-white/10 text-white">
                  <MapPin className="h-3.5 w-3.5 text-blue-400" />
                  <span>
                    {currentLocation.lat.toFixed(6)}, {currentLocation.lng.toFixed(6)}
                  </span>
                </div>

                {/* SLS Info Display */}
                {slsLoading && (
                  <div className="flex items-center gap-2 text-xs bg-blue-500/80 backdrop-blur-sm px-2 py-1 rounded-lg">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    <span className="text-white font-medium">Mendeteksi wilayah SLS...</span>
                  </div>
                )}

                {slsInfo && (
                  <div className="bg-green-500/90 backdrop-blur-sm px-3 py-2 rounded-lg border border-green-400/20">
                    <div className="flex items-center gap-2 mb-1">
                      <CheckCircle2 className="h-3.5 w-3.5 text-white" />
                      <span className="text-white font-bold text-xs">SLS Terdeteksi</span>
                    </div>
                    <div className="text-white text-[10px] space-y-0.5">
                      <div className="font-bold">{slsInfo.slsCode} - {slsInfo.slsName}</div>
                      <div>{slsInfo.kecamatan}, {slsInfo.kabupaten}</div>
                    </div>
                  </div>
                )}

                {slsError && (
                  <div className="bg-yellow-500/90 backdrop-blur-sm px-3 py-2 rounded-lg">
                    <span className="text-white text-[10px] font-medium">{slsError}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Form fields - add SLS Code field (read-only) */}
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
              {/* Display SLS Code if detected */}
              {slsInfo && (
                <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                  <div className="flex items-center gap-2 mb-2">
                    <CheckCircle2 className="h-4 w-4 text-green-600" />
                    <span className="text-sm font-semibold text-green-900">
                      Wilayah SLS Terdeteksi
                    </span>
                  </div>
                  <div className="text-xs text-green-800 space-y-1">
                    <div className="font-bold">Kode SLS: {slsInfo.slsCode}</div>
                    <div>Nama: {slsInfo.slsName}</div>
                    <div>Kecamatan: {slsInfo.kecamatan}</div>
                    <div>Kabupaten: {slsInfo.kabupaten}</div>
                  </div>
                </div>
              )}

              {/* ... existing form fields ... */}
            </form>
          </Form>
        </div>
      </SheetContent>
    </Sheet>
  );
}
```

## 📊 Data Preparation: Import SLS Boundaries

### Format GeoJSON untuk SLS

Contoh data SLS yang harus di-import ke database:

```json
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
}
```

### Script untuk Import Data SLS

File: `prisma/seed-sls.ts`

```typescript
import { PrismaClient } from "@prisma/client";
import * as fs from "fs";

const prisma = new PrismaClient();

async function main() {
  // Load GeoJSON file dari BPS/pihak yang menyediakan
  const slsData = JSON.parse(
    fs.readFileSync("./data/sls-kaltara.geojson", "utf-8")
  );

  console.log("Importing SLS boundaries...");

  for (const feature of slsData.features) {
    const { slsCode, slsName, kecamatan, kabupaten, provinsi } =
      feature.properties;

    await prisma.sLSBoundary.upsert({
      where: { slsCode },
      update: {
        slsName,
        kecamatan,
        kabupaten,
        provinsi,
        geojson: feature.geometry,
      },
      create: {
        slsCode,
        slsName,
        kecamatan,
        kabupaten,
        provinsi,
        geojson: feature.geometry,
      },
    });

    console.log(`✓ Imported SLS: ${slsCode} - ${slsName}`);
  }

  console.log("Done!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
```

Jalankan:
```bash
tsx prisma/seed-sls.ts
```

## 🎨 Enhanced UI Features

### 1. Visual Feedback saat Geotagging

Tambahkan highlight polygon SLS yang terdeteksi di map:

```typescript
// Di Map.tsx
useEffect(() => {
  if (!map.current || !slsInfo) return;

  // Highlight detected SLS
  map.current.setFilter("sls-fill", ["==", "slsCode", slsInfo.slsCode]);
  map.current.setPaintProperty("sls-fill", "fill-color", "#22c55e");
  map.current.setPaintProperty("sls-fill", "fill-opacity", 0.3);
}, [slsInfo]);
```

### 2. SLS Selector (Manual Override)

Jika koordinat di luar SLS atau petugas ingin override:

```typescript
<FormField
  control={form.control}
  name="slsCode"
  render={({ field }) => (
    <FormItem>
      <FormLabel>Kode SLS</FormLabel>
      <Select
        onValueChange={field.onChange}
        value={field.value || slsInfo?.slsCode}
      >
        <FormControl>
          <SelectTrigger>
            <SelectValue placeholder="Pilih SLS (opsional)" />
          </SelectTrigger>
        </FormControl>
        <SelectContent>
          {/* Load dari API */}
          <SelectItem value="6503011001">
            6503011001 - Tanjung Selor Hilir
          </SelectItem>
          {/* ... more options */}
        </SelectContent>
      </Select>
      <FormMessage />
    </FormItem>
  )}
/>
```

## 🚀 Advanced Features

### 1. Offline Point-in-Polygon Detection

Store SLS boundaries di IndexedDB untuk offline support:

```typescript
// src/lib/db.ts
import Dexie from "dexie";

export class AppDatabase extends Dexie {
  businesses!: Dexie.Table<Business, number>;
  slsBoundaries!: Dexie.Table<SLSBoundary, number>; // ✅ Add this

  constructor() {
    super("PustakaDB");
    this.version(2).stores({
      businesses: "++id, createdAt, isSynced",
      slsBoundaries: "++id, slsCode", // ✅ Add this
    });
  }
}
```

Sync SLS boundaries saat online:
```typescript
async function syncSLSBoundaries() {
  const response = await fetch("/api/sls-boundaries");
  const data = await response.json();

  await db.slsBoundaries.clear();
  await db.slsBoundaries.bulkAdd(
    data.features.map((f: any) => ({
      slsCode: f.properties.slsCode,
      slsName: f.properties.slsName,
      kecamatan: f.properties.kecamatan,
      kabupaten: f.properties.kabupaten,
      provinsi: f.properties.provinsi,
      geojson: f.geometry,
    }))
  );
}
```

Detect SLS secara offline:
```typescript
import * as turf from "@turf/turf";

async function detectSLSOffline(lat: number, lng: number) {
  const point = turf.point([lng, lat]);
  const boundaries = await db.slsBoundaries.toArray();

  for (const boundary of boundaries) {
    const isInside = turf.booleanPointInPolygon(point, boundary.geojson);
    if (isInside) {
      return boundary;
    }
  }

  return null;
}
```

### 2. Performance Optimization dengan Spatial Index

Untuk database besar (ratusan/ribuan SLS), gunakan:

**Option A: PostGIS Extension (Recommended untuk Production)**

```sql
-- Enable PostGIS
CREATE EXTENSION IF NOT EXISTS postgis;

-- Convert geojson column to geometry
ALTER TABLE "SLSBoundary"
  ADD COLUMN geom geometry(Polygon, 4326);

-- Update geometry from geojson
UPDATE "SLSBoundary"
  SET geom = ST_GeomFromGeoJSON(geojson::text);

-- Create spatial index
CREATE INDEX idx_sls_geom ON "SLSBoundary" USING GIST(geom);
```

Query dengan PostGIS (jauh lebih cepat):
```typescript
// In API route
const result = await prisma.$queryRaw`
  SELECT
    "slsCode",
    "slsName",
    "kecamatan",
    "kabupaten",
    "provinsi"
  FROM "SLSBoundary"
  WHERE ST_Contains(
    geom,
    ST_SetSRID(ST_Point(${longitude}, ${latitude}), 4326)
  )
  LIMIT 1
`;
```

**Option B: Pre-filter dengan Bounding Box**

```typescript
// Filter SLS by bounding box first, then check exact polygon
const bbox = [
  longitude - 0.1, // west
  latitude - 0.1,  // south
  longitude + 0.1, // east
  latitude + 0.1,  // north
];

const nearbyBoundaries = boundaries.filter((boundary) => {
  const bboxPolygon = turf.bboxPolygon(bbox);
  return turf.booleanIntersects(bboxPolygon, boundary.geojson);
});

// Then check exact point-in-polygon only on nearby boundaries
for (const boundary of nearbyBoundaries) {
  // ... check if point is inside ...
}
```

### 3. Analytics & Reporting

Query usaha per SLS:

```typescript
// API: /api/analytics/sls-summary
const summary = await prisma.business.groupBy({
  by: ["slsCode"],
  _count: {
    id: true,
  },
  _avg: {
    accuracy: true,
  },
});

// Return:
// [
//   { slsCode: "6503011001", count: 125, avgAccuracy: 8.5 },
//   { slsCode: "6503011002", count: 98, avgAccuracy: 12.3 },
// ]
```

Visualisasi coverage map:

```typescript
// Color SLS polygons based on business count
map.current.addLayer({
  id: "sls-heatmap",
  type: "fill",
  source: "sls-boundaries",
  paint: {
    "fill-color": [
      "interpolate",
      ["linear"],
      ["get", "businessCount"],
      0, "#f0f0f0",
      10, "#fef08a",
      50, "#fbbf24",
      100, "#f59e0b",
      200, "#dc2626",
    ],
    "fill-opacity": 0.6,
  },
});
```

## 📱 Testing Guide

### Test Scenario 1: Point Inside SLS
```
Input: lat: 2.8340, lng: 117.3640
Expected: SLS "6503011001 - Tanjung Selor Hilir" detected
```

### Test Scenario 2: Point Outside SLS
```
Input: lat: 0.0000, lng: 0.0000 (middle of ocean)
Expected: "Koordinat tidak berada dalam wilayah SLS"
```

### Test Scenario 3: Point at SLS Boundary
```
Input: Exactly on the polygon edge
Expected: Should be detected (depends on turf.js implementation)
```

### Test Scenario 4: Offline Detection
```
1. Load app while online
2. Disconnect internet
3. Geotagging
Expected: SLS still detected using cached boundaries
```

## 🎯 Checklist Implementasi

- [ ] Install Turf.js
- [ ] Create `/api/sls-boundaries` endpoint
- [ ] Create `/api/detect-sls` endpoint
- [ ] Create `useSLSDetection` hook
- [ ] Update `BusinessForm` with SLS auto-detect
- [ ] Import SLS boundary data to database
- [ ] Test point-in-polygon detection
- [ ] Add visual feedback di map
- [ ] Implement offline detection
- [ ] Add manual SLS selector (override)
- [ ] Test edge cases (boundary, outside, etc)
- [ ] Add analytics & reporting

## 🆘 Common Issues & Solutions

### Issue: "Point not detected even though visually inside"

**Cause:** Polygon winding order atau coordinate system mismatch

**Solution:**
```typescript
// Rewind polygon to correct winding order
import { rewind } from "@turf/turf";
const correctedPolygon = rewind(polygon, { reverse: true });
```

### Issue: "Slow performance with many SLS"

**Cause:** Checking all polygons for every point

**Solution:**
- Use bounding box pre-filter
- Implement spatial indexing
- Use PostGIS for server-side detection

### Issue: "Different results online vs offline"

**Cause:** Inconsistent GeoJSON format or precision

**Solution:**
- Standardize to 6 decimal places
- Validate GeoJSON structure before import

## 📚 Resources

- [Turf.js Documentation](https://turfjs.org/)
- [GeoJSON Specification](https://geojson.org/)
- [PostGIS Documentation](https://postgis.net/documentation/)
- [BPS Data](https://sig.bps.go.id/)

---

**Implementation Time Estimate:**
- Basic implementation: 2-3 hari
- With offline support: +1 hari
- With PostGIS optimization: +1 hari
- Testing & refinement: +1 hari

**Total: 4-6 hari** untuk full implementation dengan offline support.
