# Analisis: Polygon SLS Tidak Muncul & Deteksi SLS Tidak Berfungsi

## 🔴 Masalah yang Dilaporkan

1. **Polygon batas SLS tidak muncul di basemap**
2. **Fungsi deteksi SLS tidak berfungsi**

## 🔍 Root Cause Analysis

### Masalah #1: Authentication Required (401 Unauthorized)

#### API Endpoint `/api/sls-boundaries`

**File:** `src/app/api/sls-boundaries/route.ts`

```typescript
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      // ↑ PROBLEM: API requires authentication!
    }

    // Load SLS boundaries...
  }
}
```

**Problem:**
- ✅ API endpoint **MEMBUTUHKAN LOGIN**
- ❌ Jika user belum login → 401 Unauthorized
- ❌ Polygon tidak akan load

#### Map Component - Silent Failure

**File:** `src/components/map/Map.tsx` (line 117-131)

```typescript
const loadSLSBoundaries = async () => {
    try {
        const response = await fetch("/api/sls-boundaries");
        if (response.ok) {  // ← Only loads if 200 OK
            const geojsonData = await response.json();
            // ... load to map
        }
        // ↓ PROBLEM: No error handling for 401!
    } catch (error) {
        console.error("Error loading SLS boundaries:", error);
        // Only logs network errors, not 401
    }
};
```

**Problem:**
- ❌ Tidak ada error message jika 401
- ❌ User tidak tahu kenapa polygon tidak muncul
- ❌ Silent failure - sulit debug

---

### Masalah #2: Deteksi SLS - Kemungkinan Causes

#### API Endpoint `/api/detect-sls`

**File:** `src/app/api/detect-sls/route.ts`

```typescript
export async function POST(request: NextRequest) {
  try {
    const { latitude, longitude } = await request.json();

    // NO AUTH CHECK HERE - API is public!

    // Create point from coordinates
    const point = turf.point([lng, lat]);

    // Load all SLS boundaries from database
    const boundaries = await prisma.sLSBoundary.findMany({ ... });

    // Check point in polygon
    for (const boundary of boundaries) {
      const isInside = turf.booleanPointInPolygon(point, boundary.geojson);
      if (isInside) {
        return NextResponse.json({ found: true, sls: {...} });
      }
    }

    return NextResponse.json({
      found: false,
      message: "Koordinat tidak berada dalam wilayah SLS yang terdaftar"
    });
  }
}
```

**Kemungkinan Masalah:**

1. **Coordinates Invalid**
   - Lat/Lng null atau undefined
   - Format tidak valid

2. **GeoJSON Format Issue**
   - Polygon coordinates invalid
   - MultiPolygon not handled correctly

3. **Turf.js Point-in-Polygon Issue**
   - Coordinates outside all polygons
   - Coordinate system mismatch (should be [lng, lat])

4. **Database Query Issue**
   - GeoJSON field tidak ter-parse dengan benar
   - Data corrupted

---

### Masalah #3: Hook useSLSDetection

**File:** `src/hooks/useSLSDetection.ts`

**Possible Issues:**

1. **Debounce Delay**
   - 500ms delay might seem like "not working"

2. **Error Handling**
   - Error tidak di-display dengan jelas

3. **Null Coordinates**
   - Hook might not trigger if coordinates are null

---

## 🧪 Diagnostic Checklist

### 1. Check Authentication Status

**Browser Console:**
```javascript
// Check if user is logged in
console.log('Session:', await fetch('/api/auth/session').then(r => r.json()))
```

**Expected:**
```json
{
  "user": {
    "id": "...",
    "email": "admin@sigura.local",
    "role": "ADMIN"
  }
}
```

If `session` is null → **User not logged in!**

---

### 2. Check SLS Boundaries API

**Browser Console (or Network Tab):**
```javascript
fetch('/api/sls-boundaries')
  .then(r => r.json())
  .then(data => console.log(data))
```

**If 401 Unauthorized:**
```json
{ "error": "Unauthorized" }
```
→ **Need to login first!**

**If 200 OK:**
```json
{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "properties": { "slsCode": "...", ... },
      "geometry": { "type": "Polygon", ... }
    },
    // ... 3,155 features
  ]
}
```

---

### 3. Check SLS Detection API

**Browser Console:**
```javascript
fetch('/api/detect-sls', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    latitude: 2.8374,
    longitude: 117.3645
  })
})
.then(r => r.json())
.then(data => console.log(data))
```

**If Found:**
```json
{
  "found": true,
  "sls": {
    "slsCode": "65020500020024",
    "slsName": "RT 024 RW 006",
    "desa": "...",
    "kecamatan": "TANJUNG SELOR",
    "kabupaten": "BULUNGAN"
  }
}
```

**If Not Found:**
```json
{
  "found": false,
  "message": "Koordinat tidak berada dalam wilayah SLS yang terdaftar"
}
```

---

### 4. Check Database Data

**Via Prisma Studio:**
```bash
npm run db:studio
```

1. Open: http://localhost:5555
2. Check table: `SLSBoundary`
3. Verify count: Should be 3,155 records
4. Check sample record:
   - `slsCode`: Not null
   - `geojson`: Valid JSON
   - Geometry type: Polygon or MultiPolygon

---

### 5. Check Map Layer

**Browser Console (with map loaded):**
```javascript
// Check if layer exists
map.getLayer('sls-fill')  // Should return layer object
map.getLayer('sls-outline')  // Should return layer object

// Check layer visibility
map.getLayoutProperty('sls-fill', 'visibility')  // Should be 'visible'

// Check source data
map.getSource('sls-boundaries')._data
// Should show FeatureCollection with features
```

---

## ✅ Solutions

### Solution 1: Fix Authentication for Map Load

**Option A: Remove Auth Requirement (Recommended for Public Map)**

Edit `src/app/api/sls-boundaries/route.ts`:

```typescript
export async function GET(req: NextRequest) {
  try {
    // REMOVE auth check for public polygon display
    // const session = await getServerSession(authOptions);
    // if (!session) {
    //   return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    // }

    // Demo mode check
    if (isDemoMode) {
      return NextResponse.json(MOCK_SLS_BOUNDARIES);
    }

    // Load boundaries from database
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
```

**Why:** Polygon boundaries are public information, tidak perlu authentication.

---

**Option B: Add Better Error Handling in Map Component**

Edit `src/components/map/Map.tsx`:

```typescript
const loadSLSBoundaries = async () => {
    try {
        const response = await fetch("/api/sls-boundaries");

        if (!response.ok) {
            // Log error for debugging
            const error = await response.json();
            console.error("Failed to load SLS boundaries:", response.status, error);

            if (response.status === 401) {
                console.warn("⚠️ Not logged in. SLS boundaries require authentication.");
                // Optionally: Show toast notification to user
            }
            return;
        }

        const geojsonData = await response.json();
        console.log(`✅ Loaded ${geojsonData.features?.length || 0} SLS boundaries`);

        if (map.current?.getSource("sls-boundaries")) {
            (map.current.getSource("sls-boundaries") as maplibregl.GeoJSONSource).setData(
                geojsonData
            );
        }
    } catch (error) {
        console.error("Error loading SLS boundaries:", error);
    }
};
```

---

### Solution 2: Fix SLS Detection

**Add Better Error Logging:**

Edit `src/hooks/useSLSDetection.ts`:

```typescript
useEffect(() => {
    if (!latitude || !longitude) {
      console.log("⏳ SLS Detection: Waiting for coordinates...");
      setSlsInfo(null);
      setError(null);
      return;
    }

    console.log(`📍 SLS Detection: Checking (${latitude}, ${longitude})`);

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
        console.log("🔍 SLS Detection result:", data);

        if (data.found) {
          setSlsInfo(data.sls);
          setError(null);
          console.log("✅ SLS Found:", data.sls.slsCode);
        } else {
          setSlsInfo(null);
          setError(data.message || "Koordinat tidak berada dalam wilayah SLS");
          console.warn("⚠️ SLS Not found:", data.message);
        }
      } catch (err) {
        console.error("❌ SLS Detection error:", err);
        setError("Gagal mendeteksi wilayah SLS");
        setSlsInfo(null);
      } finally {
        setLoading(false);
      }
    };

    const timer = setTimeout(detectSLS, 500);
    return () => clearTimeout(timer);
  }, [latitude, longitude]);
```

---

### Solution 3: Fix GeoJSON Format Issue

**Check and Fix Coordinate Order:**

Ensure all coordinates are in **[longitude, latitude]** format (NOT [latitude, longitude]):

```typescript
// CORRECT
const point = turf.point([lng, lat]);  // [longitude, latitude]

// WRONG
const point = turf.point([lat, lng]);  // [latitude, longitude] ❌
```

---

## 📊 Summary of Issues

| Issue | Component | Cause | Fix |
|-------|-----------|-------|-----|
| **Polygon tidak muncul** | `/api/sls-boundaries` | Requires auth (401) | Remove auth requirement |
| **Silent failure** | `Map.tsx` | No error logging | Add error handling |
| **Deteksi tidak bekerja** | `/api/detect-sls` or hook | Multiple possibilities | Add debug logging |
| **User tidak tahu** | UI | No error messages | Add user feedback |

---

## 🔧 Immediate Fix

### Quick Fix (Remove Auth from SLS Boundaries):

1. Edit `src/app/api/sls-boundaries/route.ts`
2. Comment out lines 10-14 (auth check)
3. Restart dev server
4. Test: Polygon should appear even without login

### Better Error Logging:

1. Add console.log in Map.tsx loadSLSBoundaries()
2. Add console.log in useSLSDetection hook
3. Check browser console (F12) for detailed errors

---

## 🧪 Testing Procedure

### Test 1: Polygon Display

1. **Without Login:**
   - Open app (not logged in)
   - Check if polygon appears
   - Expected: Should appear (after fix)

2. **With Login:**
   - Login as admin
   - Check if polygon appears
   - Expected: Should appear

### Test 2: SLS Detection

1. **Enable Location:**
   - Allow GPS permission
   - Wait for coordinates

2. **Capture Photo:**
   - Click "Tambah Usaha"
   - Take photo
   - Check if SLS detected

3. **Check Console:**
   ```
   📍 SLS Detection: Checking (2.8374, 117.3645)
   🔍 SLS Detection result: { found: true, sls: {...} }
   ✅ SLS Found: 65020500020024
   ```

### Test 3: Form Display

1. After capture, form should show:
   - ✅ SLS badge with green background
   - ✅ SLS code and name
   - ✅ Desa, Kecamatan, Kabupaten

---

## 📝 Recommended Actions

### Priority 1: Remove Auth Requirement
✅ Quick fix
✅ Solves polygon display immediately
✅ Makes sense for public data

### Priority 2: Add Error Logging
✅ Helps debugging
✅ Better developer experience
✅ Easier troubleshooting

### Priority 3: Add User Feedback
✅ Show loading state
✅ Show error messages
✅ Better user experience

---

**Date:** 10 Desember 2025
**Status:** 🔍 Analysis Complete
**Next Step:** Apply fixes
