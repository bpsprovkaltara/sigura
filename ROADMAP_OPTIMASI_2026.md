# ROADMAP & IMPLEMENTATION PLAN
## Optimasi Performa Aplikasi SIGURA
### Periode: Januari - Juni 2026

---

## DAFTAR ISI

1. [Executive Summary](#executive-summary)
2. [Kondisi Saat Ini](#kondisi-saat-ini)
3. [Target & KPI](#target--kpi)
4. [Roadmap Overview](#roadmap-overview)
5. [Fase 1: Quick Wins](#fase-1-quick-wins-minggu-1-2)
6. [Fase 2: Core Optimizations](#fase-2-core-optimizations-minggu-3-6)
7. [Fase 3: Advanced Features](#fase-3-advanced-features-minggu-7-12)
8. [Fase 4: Scale & Polish](#fase-4-scale--polish-minggu-13-24)
9. [Technical Specifications](#technical-specifications)
10. [Risk Assessment](#risk-assessment)
11. [Resource Requirements](#resource-requirements)
12. [Success Metrics](#success-metrics)

---

## EXECUTIVE SUMMARY

### Tujuan

Meningkatkan performa, skalabilitas, dan pengalaman pengguna aplikasi SIGURA melalui serangkaian optimasi teknis yang terencana dan terukur.

### Hasil yang Diharapkan

| Metrik | Saat Ini | Target | Peningkatan |
|--------|----------|--------|-------------|
| Waktu Sync 20 Usaha | ~60 detik | ~15 detik | 75% lebih cepat |
| Waktu Load Peta | ~3 detik | ~1 detik | 66% lebih cepat |
| Penggunaan Storage Lokal | ~50MB/20 foto | ~15MB/20 foto | 70% lebih hemat |
| API Response Time | ~500ms | ~100ms | 80% lebih cepat |
| Kapasitas Data | 1.000 usaha | 100.000 usaha | 100x lebih besar |

### Timeline

```
Jan 2026        Feb 2026        Mar 2026        Apr-Jun 2026
    │               │               │               │
    ▼               ▼               ▼               ▼
┌────────┐     ┌────────┐     ┌────────┐     ┌────────┐
│ FASE 1 │ ──► │ FASE 2 │ ──► │ FASE 3 │ ──► │ FASE 4 │
│Quick   │     │Core    │     │Advanced│     │Scale & │
│Wins    │     │Optim.  │     │Features│     │Polish  │
└────────┘     └────────┘     └────────┘     └────────┘
  2 minggu       4 minggu       6 minggu       12 minggu
```

---

## KONDISI SAAT INI

### Arsitektur Existing

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        ARSITEKTUR SAAT INI                              │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│   ┌─────────────┐         ┌─────────────┐         ┌─────────────┐      │
│   │   Client    │         │   Next.js   │         │  PostgreSQL │      │
│   │   (PWA)     │ ◄─────► │   Server    │ ◄─────► │   Database  │      │
│   │             │  HTTP   │             │  Prisma │             │      │
│   └─────────────┘         └─────────────┘         └─────────────┘      │
│         │                        │                                      │
│         │                        │                                      │
│         ▼                        ▼                                      │
│   ┌─────────────┐         ┌─────────────┐                              │
│   │  IndexedDB  │         │   File      │                              │
│   │  (Dexie)    │         │   Storage   │                              │
│   │             │         │   (Photos)  │                              │
│   └─────────────┘         └─────────────┘                              │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

### Identifikasi Bottleneck

| Area | Masalah | Severity | Dampak |
|------|---------|----------|--------|
| Sync | Sequential upload, tidak ada retry | TINGGI | Sync lambat, gagal total jika error |
| SLS Detection | Load semua boundary, linear search | TINGGI | API timeout, CPU blocking |
| State Management | O(n²) merge, no normalization | MEDIUM | Lag saat 100+ usaha |
| Photo Storage | Base64 di IndexedDB | MEDIUM | Storage limit cepat tercapai |
| API Responses | Tidak ada caching | MEDIUM | Database overload |
| Map Rendering | Marker recreation setiap render | MEDIUM | Memory leaks, lag |

---

## TARGET & KPI

### Key Performance Indicators

| KPI | Baseline | Target Fase 1 | Target Fase 2 | Target Final |
|-----|----------|---------------|---------------|--------------|
| Time to First Contentful Paint | 2.5s | 2.0s | 1.5s | 1.0s |
| Time to Interactive | 4.0s | 3.0s | 2.0s | 1.5s |
| Lighthouse Performance Score | 65 | 75 | 85 | 95 |
| API P95 Latency | 800ms | 500ms | 200ms | 100ms |
| Sync Speed (per business) | 3s | 2s | 1s | 0.5s |
| IndexedDB Usage (20 photos) | 50MB | 40MB | 20MB | 15MB |
| Concurrent Users Supported | 50 | 100 | 500 | 1000 |

### Success Criteria

- [ ] Semua API response < 200ms (P95)
- [ ] Sync 20 usaha < 20 detik
- [ ] Peta load dengan 1000+ marker tanpa lag
- [ ] Aplikasi berfungsi offline 100%
- [ ] Storage lokal efisien (< 1MB per usaha dengan foto)
- [ ] Zero downtime deployment

---

## ROADMAP OVERVIEW

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         ROADMAP 6 BULAN                                 │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  JANUARI           FEBRUARI          MARET            APR-JUN           │
│  ════════          ════════          ═════            ═══════           │
│                                                                         │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │ FASE 1: QUICK WINS (Minggu 1-2)                                  │  │
│  ├──────────────────────────────────────────────────────────────────┤  │
│  │ □ HTTP Cache Headers                                             │  │
│  │ □ Image Lazy Loading                                             │  │
│  │ □ Photo Compression                                              │  │
│  │ □ Virtual Scrolling                                              │  │
│  │ □ Code Cleanup & Dead Code Removal                               │  │
│  └──────────────────────────────────────────────────────────────────┘  │
│                                                                         │
│       ┌──────────────────────────────────────────────────────────────┐ │
│       │ FASE 2: CORE OPTIMIZATIONS (Minggu 3-6)                      │ │
│       ├──────────────────────────────────────────────────────────────┤ │
│       │ □ Parallel Sync with Concurrency Control                     │ │
│       │ □ Retry Mechanism with Exponential Backoff                   │ │
│       │ □ Normalized State Management                                │ │
│       │ □ SLS Boundary Caching                                       │ │
│       │ □ Map Component Optimization                                 │ │
│       │ □ Blob Storage untuk Photos                                  │ │
│       └──────────────────────────────────────────────────────────────┘ │
│                                                                         │
│                 ┌────────────────────────────────────────────────────┐ │
│                 │ FASE 3: ADVANCED FEATURES (Minggu 7-12)            │ │
│                 ├────────────────────────────────────────────────────┤ │
│                 │ □ Redis Caching Layer                              │ │
│                 │ □ PostGIS Spatial Indexing                         │ │
│                 │ □ Background Sync (Service Worker)                 │ │
│                 │ □ Batch API Endpoints                              │ │
│                 │ □ CDN Integration untuk Photos                     │ │
│                 │ □ Real-time Sync Status                            │ │
│                 └────────────────────────────────────────────────────┘ │
│                                                                         │
│                               ┌──────────────────────────────────────┐ │
│                               │ FASE 4: SCALE & POLISH (Minggu 13-24)│ │
│                               ├──────────────────────────────────────┤ │
│                               │ □ GraphQL Migration                  │ │
│                               │ □ Database Sharding Strategy         │ │
│                               │ □ Multi-region Deployment            │ │
│                               │ □ Performance Monitoring (APM)       │ │
│                               │ □ Load Testing & Optimization        │ │
│                               │ □ Documentation & Training           │ │
│                               └──────────────────────────────────────┘ │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## FASE 1: QUICK WINS (Minggu 1-2)

### Objektif
Implementasi optimasi yang memberikan dampak signifikan dengan effort minimal.

### Timeline Detail

```
MINGGU 1                              MINGGU 2
═══════════════════════════════════   ═══════════════════════════════════
Sen  Sel  Rab  Kam  Jum               Sen  Sel  Rab  Kam  Jum
───  ───  ───  ───  ───               ───  ───  ───  ───  ───
 │    │    │    │    │                 │    │    │    │    │
 ▼    ▼    ▼    ▼    ▼                 ▼    ▼    ▼    ▼    ▼
┌──┐ ┌──┐ ┌──┐ ┌──┐ ┌──┐             ┌──┐ ┌──┐ ┌──┐ ┌──┐ ┌──┐
│1A│ │1A│ │1B│ │1B│ │1C│             │1D│ │1D│ │1E│ │1E│ │QA│
└──┘ └──┘ └──┘ └──┘ └──┘             └──┘ └──┘ └──┘ └──┘ └──┘

1A = HTTP Cache Headers (2 hari)
1B = Image Lazy Loading (2 hari)
1C = Photo Compression (1 hari)
1D = Virtual Scrolling (2 hari)
1E = Code Cleanup (2 hari)
QA = Testing & Deployment (1 hari)
```

---

### 1A. HTTP Cache Headers

**Durasi:** 2 hari
**Kompleksitas:** Rendah
**Dampak:** Tinggi

#### Deskripsi
Menambahkan HTTP cache headers pada API responses untuk mengurangi beban database dan mempercepat response time.

#### File yang Dimodifikasi
- `src/app/api/sls-boundaries/route.ts`
- `src/app/api/businesses/viewport/route.ts`
- `src/app/api/businesses/route.ts`
- `src/app/api/photos/[...path]/route.ts`

#### Implementation Steps

**Step 1: Buat Cache Helper Utility**

```typescript
// src/lib/cache-utils.ts

export type CacheStrategy = 'no-cache' | 'short' | 'medium' | 'long' | 'immutable';

interface CacheConfig {
  maxAge: number;        // seconds
  staleWhileRevalidate?: number;
  isPrivate?: boolean;
  mustRevalidate?: boolean;
}

const CACHE_STRATEGIES: Record<CacheStrategy, CacheConfig> = {
  'no-cache': { maxAge: 0, mustRevalidate: true },
  'short': { maxAge: 60, staleWhileRevalidate: 30 },           // 1 menit
  'medium': { maxAge: 300, staleWhileRevalidate: 60 },         // 5 menit
  'long': { maxAge: 3600, staleWhileRevalidate: 300 },         // 1 jam
  'immutable': { maxAge: 31536000 },                            // 1 tahun
};

export function getCacheHeaders(strategy: CacheStrategy, isPrivate = false): HeadersInit {
  const config = CACHE_STRATEGIES[strategy];

  let cacheControl = isPrivate ? 'private' : 'public';
  cacheControl += `, max-age=${config.maxAge}`;

  if (config.staleWhileRevalidate) {
    cacheControl += `, stale-while-revalidate=${config.staleWhileRevalidate}`;
  }

  if (config.mustRevalidate) {
    cacheControl += ', must-revalidate';
  }

  return {
    'Cache-Control': cacheControl,
    'Vary': 'Accept-Encoding',
  };
}

export function withCacheHeaders(
  response: Response,
  strategy: CacheStrategy,
  isPrivate = false
): Response {
  const headers = new Headers(response.headers);
  const cacheHeaders = getCacheHeaders(strategy, isPrivate);

  Object.entries(cacheHeaders).forEach(([key, value]) => {
    headers.set(key, value);
  });

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
```

**Step 2: Apply ke SLS Boundaries API (cache 1 jam)**

```typescript
// src/app/api/sls-boundaries/route.ts
import { getCacheHeaders } from "@/lib/cache-utils";

export async function GET(req: NextRequest) {
  // ... existing logic ...

  return NextResponse.json(geojsonData, {
    headers: getCacheHeaders('long'), // Cache 1 jam
  });
}
```

**Step 3: Apply ke Viewport API (cache 1 menit, private)**

```typescript
// src/app/api/businesses/viewport/route.ts
import { getCacheHeaders } from "@/lib/cache-utils";

export async function GET(req: NextRequest) {
  // ... existing logic ...

  return NextResponse.json(geojson, {
    headers: getCacheHeaders('short', true), // Cache 1 menit, private per user
  });
}
```

**Step 4: Photos sudah immutable (sudah ada)**

```typescript
// src/app/api/photos/[...path]/route.ts
// Sudah ada: 'Cache-Control': 'public, max-age=31536000, immutable'
```

#### Testing Checklist
- [ ] Verify Cache-Control headers di browser DevTools
- [ ] Test dengan `curl -I` untuk setiap endpoint
- [ ] Pastikan cache invalidation bekerja untuk data yang berubah
- [ ] Load test untuk memastikan hit rate cache

#### Expected Results
| Endpoint | Cache Strategy | TTL | Expected Hit Rate |
|----------|----------------|-----|-------------------|
| `/api/sls-boundaries` | long | 1 jam | 95% |
| `/api/businesses/viewport` | short | 1 menit | 70% |
| `/api/photos/*` | immutable | 1 tahun | 99% |

---

### 1B. Image Lazy Loading

**Durasi:** 2 hari
**Kompleksitas:** Rendah
**Dampak:** Medium

#### Deskripsi
Implementasi lazy loading untuk foto di popup dan list menggunakan Intersection Observer.

#### File yang Dimodifikasi
- `src/components/ui/lazy-image.tsx` (baru)
- `src/components/map/BusinessPopup.tsx`
- `src/components/businesses/EditBusinessForm.tsx`

#### Implementation Steps

**Step 1: Buat LazyImage Component**

```typescript
// src/components/ui/lazy-image.tsx
"use client";

import { useState, useRef, useEffect } from "react";
import { cn } from "@/lib/utils";

interface LazyImageProps {
  src: string | undefined;
  alt: string;
  className?: string;
  placeholderClassName?: string;
  onLoad?: () => void;
  onError?: () => void;
}

export function LazyImage({
  src,
  alt,
  className,
  placeholderClassName,
  onLoad,
  onError,
}: LazyImageProps) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [isInView, setIsInView] = useState(false);
  const [hasError, setHasError] = useState(false);
  const imgRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!imgRef.current) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsInView(true);
          observer.disconnect();
        }
      },
      {
        rootMargin: "50px", // Preload 50px sebelum visible
        threshold: 0.1,
      }
    );

    observer.observe(imgRef.current);

    return () => observer.disconnect();
  }, []);

  const handleLoad = () => {
    setIsLoaded(true);
    onLoad?.();
  };

  const handleError = () => {
    setHasError(true);
    onError?.();
  };

  return (
    <div ref={imgRef} className={cn("relative overflow-hidden", className)}>
      {/* Placeholder skeleton */}
      {!isLoaded && !hasError && (
        <div
          className={cn(
            "absolute inset-0 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-pulse",
            placeholderClassName
          )}
        />
      )}

      {/* Error state */}
      {hasError && (
        <div className="absolute inset-0 bg-gray-100 flex items-center justify-center">
          <span className="text-gray-400 text-xs">Gagal memuat</span>
        </div>
      )}

      {/* Actual image */}
      {isInView && src && !hasError && (
        <img
          src={src}
          alt={alt}
          className={cn(
            "w-full h-full object-cover transition-opacity duration-300",
            isLoaded ? "opacity-100" : "opacity-0"
          )}
          onLoad={handleLoad}
          onError={handleError}
          loading="lazy"
          decoding="async"
        />
      )}
    </div>
  );
}
```

**Step 2: Update BusinessPopup**

```typescript
// src/components/map/BusinessPopup.tsx
import { LazyImage } from "@/components/ui/lazy-image";

// Ganti img tag dengan LazyImage
{photoSrc ? (
  <div className="relative h-40 w-full group overflow-hidden">
    <LazyImage
      src={photoSrc}
      alt={business.name}
      className="w-full h-full"
    />
    {/* ... overlay tetap sama ... */}
  </div>
) : (
  // ... placeholder tetap sama ...
)}
```

#### Testing Checklist
- [ ] Buka Network tab, pastikan gambar tidak load sampai scroll
- [ ] Test dengan throttling jaringan lambat
- [ ] Pastikan placeholder terlihat saat loading
- [ ] Test error state jika gambar gagal load

---

### 1C. Photo Compression

**Durasi:** 1 hari
**Kompleksitas:** Rendah
**Dampak:** Tinggi

#### Deskripsi
Kompresi foto sebelum disimpan ke IndexedDB dan upload ke server.

#### File yang Dimodifikasi
- `src/lib/image-utils.ts` (baru)
- `src/components/camera/CameraCapture.tsx`

#### Implementation Steps

**Step 1: Buat Image Compression Utility**

```typescript
// src/lib/image-utils.ts

interface CompressionOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
  format?: 'jpeg' | 'webp';
}

const DEFAULT_OPTIONS: CompressionOptions = {
  maxWidth: 1200,
  maxHeight: 1200,
  quality: 0.8,
  format: 'jpeg',
};

/**
 * Kompresi dan resize gambar
 * @param base64 - Base64 string gambar asli
 * @param options - Opsi kompresi
 * @returns Base64 string gambar terkompresi
 */
export async function compressImage(
  base64: string,
  options: CompressionOptions = {}
): Promise<string> {
  const opts = { ...DEFAULT_OPTIONS, ...options };

  return new Promise((resolve, reject) => {
    const img = new Image();

    img.onload = () => {
      // Hitung dimensi baru dengan aspect ratio
      let { width, height } = img;

      if (width > opts.maxWidth! || height > opts.maxHeight!) {
        const ratio = Math.min(
          opts.maxWidth! / width,
          opts.maxHeight! / height
        );
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }

      // Buat canvas untuk compress
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context not available'));
        return;
      }

      // Draw dengan smoothing
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, width, height);

      // Convert ke base64 dengan kompresi
      const mimeType = opts.format === 'webp' ? 'image/webp' : 'image/jpeg';
      const compressed = canvas.toDataURL(mimeType, opts.quality);

      resolve(compressed);
    };

    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = base64;
  });
}

/**
 * Buat thumbnail untuk preview cepat
 */
export async function createThumbnail(
  base64: string,
  size: number = 200
): Promise<string> {
  return compressImage(base64, {
    maxWidth: size,
    maxHeight: size,
    quality: 0.6,
  });
}

/**
 * Estimasi ukuran base64 dalam bytes
 */
export function estimateBase64Size(base64: string): number {
  // Base64 encoding menambah ~33% overhead
  const padding = (base64.match(/=/g) || []).length;
  return Math.round((base64.length * 3) / 4 - padding);
}

/**
 * Format ukuran file untuk display
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
```

**Step 2: Integrate ke CameraCapture**

```typescript
// src/components/camera/CameraCapture.tsx
import { compressImage, formatFileSize, estimateBase64Size } from "@/lib/image-utils";

// Di dalam function yang handle capture
const handleCapture = async () => {
  const originalPhoto = await capturePhoto();

  // Compress sebelum simpan
  const compressedPhoto = await compressImage(originalPhoto, {
    maxWidth: 1200,
    maxHeight: 1200,
    quality: 0.8,
  });

  const originalSize = estimateBase64Size(originalPhoto);
  const compressedSize = estimateBase64Size(compressedPhoto);

  console.log(`📸 Photo compressed: ${formatFileSize(originalSize)} → ${formatFileSize(compressedSize)}`);

  setPhoto(compressedPhoto);
};
```

#### Expected Results
| Ukuran Asli | Setelah Kompresi | Penghematan |
|-------------|------------------|-------------|
| 3 MB | 300 KB | 90% |
| 2 MB | 250 KB | 87% |
| 1 MB | 150 KB | 85% |

---

### 1D. Virtual Scrolling

**Durasi:** 2 hari
**Kompleksitas:** Medium
**Dampak:** Medium

#### Deskripsi
Implementasi virtual scrolling untuk daftar usaha agar hanya render item yang terlihat di viewport.

#### Dependency Baru
```bash
bun add @tanstack/react-virtual
```

#### File yang Dimodifikasi
- `src/components/businesses/BusinessList.tsx`

#### Implementation Steps

**Step 1: Update BusinessList dengan Virtual Scrolling**

```typescript
// src/components/businesses/BusinessList.tsx
"use client";

import { useVirtualizer } from '@tanstack/react-virtual';
import { useRef } from 'react';

interface BusinessListProps {
  businesses: BusinessWithSyncStatus[];
  onEdit: (business: BusinessWithSyncStatus) => void;
  onDelete: (business: BusinessWithSyncStatus) => void;
}

export function BusinessList({ businesses, onEdit, onDelete }: BusinessListProps) {
  const parentRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: businesses.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 120, // Estimasi tinggi per item
    overscan: 5, // Render 5 item tambahan di luar viewport
  });

  const virtualItems = virtualizer.getVirtualItems();

  return (
    <div
      ref={parentRef}
      className="h-[calc(100vh-200px)] overflow-auto"
    >
      <div
        style={{
          height: `${virtualizer.getTotalSize()}px`,
          width: '100%',
          position: 'relative',
        }}
      >
        {virtualItems.map((virtualItem) => {
          const business = businesses[virtualItem.index];

          return (
            <div
              key={virtualItem.key}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                height: `${virtualItem.size}px`,
                transform: `translateY(${virtualItem.start}px)`,
              }}
            >
              <BusinessListItem
                business={business}
                onEdit={() => onEdit(business)}
                onDelete={() => onDelete(business)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
```

#### Testing Checklist
- [ ] Test dengan 1000+ items
- [ ] Pastikan scroll smooth tanpa lag
- [ ] Verify memory usage stabil
- [ ] Test pada device low-end

---

### 1E. Code Cleanup

**Durasi:** 2 hari
**Kompleksitas:** Rendah
**Dampak:** Rendah (maintenance)

#### Deskripsi
Membersihkan unused imports, dead code, dan memperbaiki TypeScript warnings.

#### Files yang Perlu Dibersihkan

Berdasarkan diagnostics yang terdeteksi:

```typescript
// src/components/map/Map.tsx
// Hapus unused imports:
// - Dialog, DialogContent, DialogHeader, DialogTitle (line 27)
// - getCategoryColorExpression (line 36)
// - getCategoryColor (line 39)
// - getPhotoUrl (line 41) - jika tidak digunakan langsung di Map
// - session (line 108) - atau gunakan
// - isLoadingBusinesses (line 116) - atau tampilkan loading indicator

// src/app/api/upload/route.ts
// - req parameter tidak digunakan (line 18)
```

#### Implementation Checklist
- [ ] Run `bun run lint` dan fix semua warnings
- [ ] Remove semua unused imports
- [ ] Remove dead code dan commented code
- [ ] Add proper TypeScript types (replace `any`)
- [ ] Update ESLint config jika perlu

---

## FASE 2: CORE OPTIMIZATIONS (Minggu 3-6)

### Objektif
Implementasi optimasi inti yang memerlukan perubahan arsitektur lebih dalam.

### Timeline Detail

```
MINGGU 3                MINGGU 4                MINGGU 5                MINGGU 6
════════════════        ════════════════        ════════════════        ════════════════
┌────────────────┐      ┌────────────────┐      ┌────────────────┐      ┌────────────────┐
│ 2A: Parallel   │      │ 2C: Normalized │      │ 2E: Map        │      │ Integration    │
│     Sync       │      │     State      │      │    Optimization│      │ Testing        │
│                │      │                │      │                │      │                │
│ 2B: Retry      │      │ 2D: SLS        │      │ 2F: Blob       │      │ Performance    │
│     Mechanism  │      │     Caching    │      │    Storage     │      │ Benchmarking   │
└────────────────┘      └────────────────┘      └────────────────┘      └────────────────┘
```

---

### 2A. Parallel Sync with Concurrency Control

**Durasi:** 3 hari
**Kompleksitas:** Medium-Tinggi
**Dampak:** Sangat Tinggi

#### Deskripsi
Mengubah sync dari sequential ke parallel dengan batasan concurrency untuk mengoptimalkan bandwidth tanpa overload server.

#### File yang Dimodifikasi
- `src/lib/sync.ts` (major refactor)
- `src/lib/sync-queue.ts` (baru)

#### Implementation Steps

**Step 1: Buat Sync Queue dengan Concurrency Control**

```typescript
// src/lib/sync-queue.ts

interface QueueTask<T> {
  id: string;
  execute: () => Promise<T>;
  resolve: (value: T) => void;
  reject: (error: Error) => void;
  retryCount: number;
  priority: number;
}

interface SyncQueueOptions {
  concurrency: number;
  maxRetries: number;
  retryDelay: number;
  onProgress?: (completed: number, total: number, current: string) => void;
}

export class SyncQueue<T> {
  private queue: QueueTask<T>[] = [];
  private running = 0;
  private completed = 0;
  private total = 0;
  private options: SyncQueueOptions;

  constructor(options: Partial<SyncQueueOptions> = {}) {
    this.options = {
      concurrency: 3,
      maxRetries: 3,
      retryDelay: 1000,
      ...options,
    };
  }

  /**
   * Tambah task ke queue
   */
  add(
    id: string,
    execute: () => Promise<T>,
    priority: number = 0
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const task: QueueTask<T> = {
        id,
        execute,
        resolve,
        reject,
        retryCount: 0,
        priority,
      };

      // Insert berdasarkan priority (higher = earlier)
      const insertIndex = this.queue.findIndex(t => t.priority < priority);
      if (insertIndex === -1) {
        this.queue.push(task);
      } else {
        this.queue.splice(insertIndex, 0, task);
      }

      this.total++;
      this.processNext();
    });
  }

  /**
   * Process task berikutnya jika slot tersedia
   */
  private async processNext(): Promise<void> {
    if (this.running >= this.options.concurrency || this.queue.length === 0) {
      return;
    }

    const task = this.queue.shift()!;
    this.running++;

    try {
      const result = await this.executeWithRetry(task);
      task.resolve(result);
      this.completed++;
      this.options.onProgress?.(this.completed, this.total, task.id);
    } catch (error) {
      task.reject(error as Error);
    } finally {
      this.running--;
      this.processNext();
    }
  }

  /**
   * Execute dengan retry logic
   */
  private async executeWithRetry(task: QueueTask<T>): Promise<T> {
    while (task.retryCount <= this.options.maxRetries) {
      try {
        return await task.execute();
      } catch (error) {
        task.retryCount++;

        if (task.retryCount > this.options.maxRetries) {
          throw error;
        }

        // Exponential backoff
        const delay = this.options.retryDelay * Math.pow(2, task.retryCount - 1);
        console.log(`⏳ Retrying ${task.id} in ${delay}ms (attempt ${task.retryCount})`);
        await this.sleep(delay);
      }
    }

    throw new Error(`Max retries exceeded for ${task.id}`);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Reset queue state
   */
  reset(): void {
    this.queue = [];
    this.running = 0;
    this.completed = 0;
    this.total = 0;
  }

  /**
   * Get current progress
   */
  getProgress(): { completed: number; total: number; running: number } {
    return {
      completed: this.completed,
      total: this.total,
      running: this.running,
    };
  }
}
```

**Step 2: Refactor sync.ts**

```typescript
// src/lib/sync.ts
import { db, Business } from "./db";
import { SyncQueue } from "./sync-queue";
import { compressImage } from "./image-utils";

interface SyncResult {
  success: boolean;
  synced: number;
  failed: number;
  errors: string[];
}

interface SyncProgress {
  phase: 'preparing' | 'uploading-photos' | 'syncing-data' | 'cleanup' | 'complete';
  current: number;
  total: number;
  currentItem?: string;
}

type SyncProgressCallback = (progress: SyncProgress) => void;

/**
 * Upload foto dengan kompresi
 */
async function uploadPhoto(business: Business): Promise<string | undefined> {
  if (!business.photo) return business.photoUrl;
  if (business.photoUrl) return business.photoUrl;

  // Compress sebelum upload
  const compressed = await compressImage(business.photo, {
    maxWidth: 1200,
    quality: 0.8,
  });

  const response = await fetch("/api/upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ imageData: compressed }),
  });

  if (!response.ok) {
    throw new Error(`Photo upload failed: ${response.statusText}`);
  }

  const result = await response.json();
  return result.photoUrl;
}

/**
 * Sync single business ke server
 */
async function syncBusinessData(
  business: Business,
  photoUrl: string | undefined
): Promise<string> {
  const businessData = {
    name: business.name,
    commercialName: business.commercialName || "-",
    ownerName: business.ownerName || "-",
    address: business.address,
    phone: business.phone,
    whatsapp: business.whatsapp,
    email: business.email,
    website: business.website,
    businessActivity: business.businessActivity,
    yearEstablished: business.yearEstablished,
    products: business.products || "-",
    nib: business.nib,
    category: business.category,
    kbli: business.kbli,
    status: business.status || "ACTIVE",
    latitude: business.latitude,
    longitude: business.longitude,
    accuracy: business.accuracy,
    photoUrl: photoUrl,
    slsCode: business.slsCode,
  };

  const response = await fetch("/api/businesses", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(businessData),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Sync failed");
  }

  const created = await response.json();
  return created.id;
}

/**
 * Sync semua unsynced businesses dengan parallel processing
 */
export async function syncAllBusinesses(
  onProgress?: SyncProgressCallback
): Promise<SyncResult> {
  const result: SyncResult = {
    success: true,
    synced: 0,
    failed: 0,
    errors: [],
  };

  try {
    // Get unsynced businesses
    const unsyncedBusinesses = await db.businesses
      .filter((b) => !b.isSynced)
      .toArray();

    if (unsyncedBusinesses.length === 0) {
      onProgress?.({ phase: 'complete', current: 0, total: 0 });
      return result;
    }

    const total = unsyncedBusinesses.length;
    console.log(`🔄 Starting parallel sync for ${total} businesses`);

    // Phase 1: Upload photos (parallel, max 3 concurrent)
    onProgress?.({ phase: 'uploading-photos', current: 0, total });

    const photoQueue = new SyncQueue<{ businessId: number; photoUrl: string | undefined }>({
      concurrency: 3,
      maxRetries: 3,
      retryDelay: 1000,
      onProgress: (completed, total, current) => {
        onProgress?.({
          phase: 'uploading-photos',
          current: completed,
          total,
          currentItem: current
        });
      },
    });

    const photoResults = await Promise.allSettled(
      unsyncedBusinesses.map((business) =>
        photoQueue.add(
          `photo-${business.id}`,
          async () => ({
            businessId: business.id!,
            photoUrl: await uploadPhoto(business),
          })
        )
      )
    );

    // Build photo URL map
    const photoUrlMap = new Map<number, string | undefined>();
    photoResults.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        photoUrlMap.set(result.value.businessId, result.value.photoUrl);
      } else {
        console.error(`Photo upload failed for business ${unsyncedBusinesses[index].id}:`, result.reason);
      }
    });

    // Phase 2: Sync business data (parallel, max 5 concurrent)
    onProgress?.({ phase: 'syncing-data', current: 0, total });

    const syncQueue = new SyncQueue<{ businessId: number; serverId: string }>({
      concurrency: 5,
      maxRetries: 2,
      retryDelay: 500,
      onProgress: (completed, total, current) => {
        onProgress?.({
          phase: 'syncing-data',
          current: completed,
          total,
          currentItem: current
        });
      },
    });

    const syncResults = await Promise.allSettled(
      unsyncedBusinesses.map((business) =>
        syncQueue.add(
          `sync-${business.id}`,
          async () => {
            const photoUrl = photoUrlMap.get(business.id!);
            const serverId = await syncBusinessData(business, photoUrl);
            return { businessId: business.id!, serverId };
          }
        )
      )
    );

    // Phase 3: Update local database
    onProgress?.({ phase: 'cleanup', current: 0, total });

    for (let i = 0; i < syncResults.length; i++) {
      const syncResult = syncResults[i];
      const business = unsyncedBusinesses[i];

      if (syncResult.status === 'fulfilled') {
        await db.businesses.update(business.id!, {
          serverId: syncResult.value.serverId,
          photoUrl: photoUrlMap.get(business.id!),
          photo: "", // Clear local blob
          isSynced: true,
          syncedAt: new Date(),
        });
        result.synced++;
      } else {
        result.failed++;
        result.errors.push(`Failed: ${business.name} - ${syncResult.reason}`);
      }
    }

    result.success = result.failed === 0;

    console.log(`📊 Sync complete: ${result.synced} synced, ${result.failed} failed`);
    onProgress?.({ phase: 'complete', current: result.synced, total });

    return result;
  } catch (error) {
    console.error("❌ Sync error:", error);
    result.success = false;
    result.errors.push(error instanceof Error ? error.message : "Unknown error");
    return result;
  }
}
```

#### Testing Checklist
- [ ] Test sync dengan 20 businesses
- [ ] Verify parallel uploads (check Network tab)
- [ ] Test retry mechanism (disconnect/reconnect)
- [ ] Verify progress callback accuracy
- [ ] Test dengan jaringan lambat (throttling)

#### Expected Results
| Jumlah Usaha | Waktu Sebelum | Waktu Sesudah | Improvement |
|--------------|---------------|---------------|-------------|
| 5 | 15 detik | 5 detik | 67% |
| 10 | 30 detik | 8 detik | 73% |
| 20 | 60 detik | 15 detik | 75% |

---

### 2B. Retry Mechanism with Exponential Backoff

**Durasi:** 1 hari
**Kompleksitas:** Rendah
**Dampak:** Tinggi

#### Deskripsi
Sudah terintegrasi di SyncQueue (2A). Bagian ini memastikan retry logic bekerja dengan baik.

#### Configuration
```typescript
// Retry configuration
const RETRY_CONFIG = {
  maxRetries: 3,
  baseDelay: 1000,  // 1 detik
  maxDelay: 30000,  // 30 detik max
  backoffMultiplier: 2,
};

// Delay calculation: baseDelay * (backoffMultiplier ^ retryCount)
// Retry 1: 1000ms
// Retry 2: 2000ms
// Retry 3: 4000ms
```

---

### 2C. Normalized State Management

**Durasi:** 3 hari
**Kompleksitas:** Medium
**Dampak:** Medium

#### Deskripsi
Refactor state management untuk menggunakan normalized structure, mengurangi kompleksitas merge dari O(n²) ke O(n).

#### File yang Dimodifikasi
- `src/store/useBusinessStore.ts` (baru)
- `src/app/businesses/page.tsx`

#### Implementation Steps

**Step 1: Buat Normalized Store**

```typescript
// src/store/useBusinessStore.ts
import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { Business } from '@/lib/db';

interface BusinessWithSyncStatus extends Business {
  syncStatus: 'local' | 'syncing' | 'database' | 'both';
}

interface BusinessState {
  // Normalized data
  businessesById: Record<string, BusinessWithSyncStatus>;
  businessIds: string[];

  // UI state
  isLoading: boolean;
  error: string | null;

  // Actions
  setBusinesses: (businesses: BusinessWithSyncStatus[]) => void;
  addBusiness: (business: BusinessWithSyncStatus) => void;
  updateBusiness: (id: string, updates: Partial<BusinessWithSyncStatus>) => void;
  removeBusiness: (id: string) => void;

  // Merge local + server data efficiently
  mergeBusinesses: (local: Business[], server: Business[]) => void;

  // Selectors (computed)
  getBusinessById: (id: string) => BusinessWithSyncStatus | undefined;
  getAllBusinesses: () => BusinessWithSyncStatus[];
  getUnsyncedBusinesses: () => BusinessWithSyncStatus[];
}

export const useBusinessStore = create<BusinessState>()(
  immer((set, get) => ({
    businessesById: {},
    businessIds: [],
    isLoading: false,
    error: null,

    setBusinesses: (businesses) => {
      set((state) => {
        state.businessesById = {};
        state.businessIds = [];

        businesses.forEach((business) => {
          const id = business.serverId || `local-${business.id}`;
          state.businessesById[id] = business;
          state.businessIds.push(id);
        });
      });
    },

    addBusiness: (business) => {
      set((state) => {
        const id = business.serverId || `local-${business.id}`;
        if (!state.businessesById[id]) {
          state.businessesById[id] = business;
          state.businessIds.push(id);
        }
      });
    },

    updateBusiness: (id, updates) => {
      set((state) => {
        if (state.businessesById[id]) {
          Object.assign(state.businessesById[id], updates);
        }
      });
    },

    removeBusiness: (id) => {
      set((state) => {
        delete state.businessesById[id];
        state.businessIds = state.businessIds.filter((bId) => bId !== id);
      });
    },

    mergeBusinesses: (local, server) => {
      set((state) => {
        const newById: Record<string, BusinessWithSyncStatus> = {};
        const newIds: string[] = [];
        const processedServerIds = new Set<string>();

        // Process local businesses first
        local.forEach((business) => {
          const localId = `local-${business.id}`;

          if (business.isSynced && business.serverId) {
            // Already synced - will be in server data
            processedServerIds.add(business.serverId);
          } else {
            // Local only
            newById[localId] = {
              ...business,
              syncStatus: 'local',
            };
            newIds.push(localId);
          }
        });

        // Process server businesses
        server.forEach((business) => {
          const serverId = business.id as string;

          if (processedServerIds.has(serverId)) {
            // Synced from local
            newById[serverId] = {
              ...business,
              syncStatus: 'both',
            };
          } else {
            // Server only
            newById[serverId] = {
              ...business,
              syncStatus: 'database',
            };
          }
          newIds.push(serverId);
        });

        state.businessesById = newById;
        state.businessIds = newIds;
      });
    },

    getBusinessById: (id) => get().businessesById[id],

    getAllBusinesses: () => {
      const state = get();
      return state.businessIds.map((id) => state.businessesById[id]);
    },

    getUnsyncedBusinesses: () => {
      const state = get();
      return state.businessIds
        .map((id) => state.businessesById[id])
        .filter((b) => b.syncStatus === 'local');
    },
  }))
);
```

#### Testing Checklist
- [ ] Test merge dengan 100 local + 100 server businesses
- [ ] Verify O(n) complexity (no nested loops)
- [ ] Test add/update/remove operations
- [ ] Verify no duplicate entries

---

### 2D. SLS Boundary Caching

**Durasi:** 2 hari
**Kompleksitas:** Medium
**Dampak:** Tinggi

#### Deskripsi
Cache SLS boundaries di memory untuk menghindari load ulang setiap request.

#### File yang Dimodifikasi
- `src/lib/sls-cache.ts` (baru)
- `src/app/api/detect-sls/route.ts`
- `src/app/api/sls-boundaries/route.ts`

#### Implementation Steps

**Step 1: Buat SLS Cache Module**

```typescript
// src/lib/sls-cache.ts
import * as turf from '@turf/turf';

interface SLSBoundary {
  slsCode: string;
  slsName: string;
  desa: string;
  kecamatan: string;
  kabupaten: string;
  provinsi: string;
  geojson: GeoJSON.Polygon | GeoJSON.MultiPolygon;
}

interface SLSCacheData {
  boundaries: SLSBoundary[];
  loadedAt: Date;
  version: string;
}

class SLSBoundaryCache {
  private cache: SLSCacheData | null = null;
  private loading: Promise<void> | null = null;
  private readonly CACHE_TTL = 60 * 60 * 1000; // 1 jam

  /**
   * Load boundaries dari database (lazy load)
   */
  async ensureLoaded(): Promise<void> {
    // Sudah loaded dan belum expired
    if (this.cache && this.isValid()) {
      return;
    }

    // Sedang loading, tunggu
    if (this.loading) {
      await this.loading;
      return;
    }

    // Load baru
    this.loading = this.loadFromDatabase();
    await this.loading;
    this.loading = null;
  }

  private async loadFromDatabase(): Promise<void> {
    const { prisma } = await import('@/lib/prisma');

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

    this.cache = {
      boundaries: boundaries.map((b) => ({
        ...b,
        geojson: b.geojson as GeoJSON.Polygon | GeoJSON.MultiPolygon,
      })),
      loadedAt: new Date(),
      version: Date.now().toString(),
    };

    console.log(`📍 SLS Cache loaded: ${boundaries.length} boundaries`);
  }

  private isValid(): boolean {
    if (!this.cache) return false;
    const age = Date.now() - this.cache.loadedAt.getTime();
    return age < this.CACHE_TTL;
  }

  /**
   * Detect SLS code dari koordinat
   */
  async detectSLS(
    lat: number,
    lng: number
  ): Promise<SLSBoundary | null> {
    await this.ensureLoaded();

    if (!this.cache) return null;

    const point = turf.point([lng, lat]);

    for (const boundary of this.cache.boundaries) {
      try {
        const polygon = turf.feature(boundary.geojson);
        if (turf.booleanPointInPolygon(point, polygon)) {
          return boundary;
        }
      } catch (error) {
        console.error(`Error checking boundary ${boundary.slsCode}:`, error);
      }
    }

    return null;
  }

  /**
   * Get all boundaries sebagai GeoJSON FeatureCollection
   */
  async getGeoJSON(): Promise<GeoJSON.FeatureCollection> {
    await this.ensureLoaded();

    if (!this.cache) {
      return { type: 'FeatureCollection', features: [] };
    }

    return {
      type: 'FeatureCollection',
      features: this.cache.boundaries.map((b) => ({
        type: 'Feature' as const,
        properties: {
          slsCode: b.slsCode,
          slsName: b.slsName,
          desa: b.desa,
          kecamatan: b.kecamatan,
          kabupaten: b.kabupaten,
        },
        geometry: b.geojson,
      })),
    };
  }

  /**
   * Invalidate cache (panggil saat data berubah)
   */
  invalidate(): void {
    this.cache = null;
    console.log('📍 SLS Cache invalidated');
  }

  /**
   * Get cache stats
   */
  getStats(): { loaded: boolean; count: number; age: number } {
    return {
      loaded: this.cache !== null,
      count: this.cache?.boundaries.length ?? 0,
      age: this.cache ? Date.now() - this.cache.loadedAt.getTime() : 0,
    };
  }
}

// Singleton instance
export const slsCache = new SLSBoundaryCache();
```

**Step 2: Update detect-sls API**

```typescript
// src/app/api/detect-sls/route.ts
import { slsCache } from "@/lib/sls-cache";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const lat = parseFloat(searchParams.get("lat") || "");
  const lng = parseFloat(searchParams.get("lng") || "");

  if (isNaN(lat) || isNaN(lng)) {
    return NextResponse.json(
      { error: "Invalid coordinates" },
      { status: 400 }
    );
  }

  const boundary = await slsCache.detectSLS(lat, lng);

  if (!boundary) {
    return NextResponse.json(
      { error: "SLS not found" },
      { status: 404 }
    );
  }

  return NextResponse.json({
    slsCode: boundary.slsCode,
    slsName: boundary.slsName,
    desa: boundary.desa,
    kecamatan: boundary.kecamatan,
    kabupaten: boundary.kabupaten,
  });
}
```

#### Expected Results
| Metrik | Sebelum | Sesudah |
|--------|---------|---------|
| First SLS Detection | ~500ms | ~500ms (cold) / ~5ms (warm) |
| Subsequent Detections | ~500ms | ~5ms |
| Memory Usage | 0 | ~10-50MB (tergantung jumlah boundary) |

---

### 2E. Map Component Optimization

**Durasi:** 2 hari
**Kompleksitas:** Medium
**Dampak:** Medium

#### Deskripsi
Optimasi rendering map dengan marker pooling dan memoization.

#### File yang Dimodifikasi
- `src/components/map/Map.tsx`
- `src/components/map/BusinessPopup.tsx`

#### Implementation Steps

**Step 1: Memoize BusinessPopup**

```typescript
// src/components/map/BusinessPopup.tsx
import { memo } from 'react';

export const BusinessPopup = memo(function BusinessPopup({
  business,
  onEdit,
  onDelete,
  readonly = false,
}: BusinessPopupProps) {
  // ... existing implementation ...
});

// Tambahkan comparison function untuk mencegah unnecessary re-renders
BusinessPopup.displayName = 'BusinessPopup';
```

**Step 2: Implement Marker Pool**

```typescript
// src/lib/marker-pool.ts
import maplibregl from 'maplibre-gl';

interface PooledMarker {
  marker: maplibregl.Marker;
  inUse: boolean;
  businessId?: number;
}

export class MarkerPool {
  private pool: PooledMarker[] = [];
  private createMarker: () => maplibregl.Marker;

  constructor(createMarker: () => maplibregl.Marker, initialSize = 20) {
    this.createMarker = createMarker;

    // Pre-allocate markers
    for (let i = 0; i < initialSize; i++) {
      this.pool.push({
        marker: this.createMarker(),
        inUse: false,
      });
    }
  }

  /**
   * Get marker dari pool atau buat baru
   */
  acquire(businessId: number): maplibregl.Marker {
    // Cari marker yang tidak digunakan
    let pooled = this.pool.find((p) => !p.inUse);

    if (!pooled) {
      // Pool habis, buat baru
      pooled = {
        marker: this.createMarker(),
        inUse: false,
      };
      this.pool.push(pooled);
    }

    pooled.inUse = true;
    pooled.businessId = businessId;
    return pooled.marker;
  }

  /**
   * Kembalikan marker ke pool
   */
  release(businessId: number): void {
    const pooled = this.pool.find((p) => p.businessId === businessId);
    if (pooled) {
      pooled.inUse = false;
      pooled.businessId = undefined;
      pooled.marker.remove();
    }
  }

  /**
   * Release semua markers
   */
  releaseAll(): void {
    this.pool.forEach((p) => {
      p.inUse = false;
      p.businessId = undefined;
      p.marker.remove();
    });
  }

  /**
   * Get pool stats
   */
  getStats(): { total: number; inUse: number; available: number } {
    const inUse = this.pool.filter((p) => p.inUse).length;
    return {
      total: this.pool.length,
      inUse,
      available: this.pool.length - inUse,
    };
  }
}
```

---

### 2F. Blob Storage untuk Photos

**Durasi:** 2 hari
**Kompleksitas:** Medium
**Dampak:** Medium

#### Deskripsi
Mengubah penyimpanan foto dari base64 string ke Blob untuk menghemat storage.

#### File yang Dimodifikasi
- `src/lib/db.ts`
- `src/lib/photo-storage.ts` (baru)
- `src/components/camera/CameraCapture.tsx`

#### Implementation Steps

**Step 1: Update Database Schema**

```typescript
// src/lib/db.ts
export interface Business {
  id?: number;
  serverId?: string;
  // ... other fields ...

  // Photo storage - gunakan Blob bukan string
  photoBlob?: Blob;  // Binary storage (lebih efisien)
  photo?: string;    // Legacy base64 (untuk backward compatibility)
  photoUrl?: string; // Server URL

  // ... other fields ...
}

export class AppDatabase extends Dexie {
  businesses!: Table<Business>;

  constructor() {
    super("SiguraDB");

    // Version 4: Migrate to blob storage
    this.version(4).stores({
      businesses: "++id, serverId, name, category, status, isSynced, createdAt",
    });
  }
}
```

**Step 2: Buat Photo Storage Utilities**

```typescript
// src/lib/photo-storage.ts

/**
 * Convert base64 ke Blob
 */
export function base64ToBlob(base64: string): Blob {
  const parts = base64.split(';base64,');
  const mimeType = parts[0].replace('data:', '');
  const byteCharacters = atob(parts[1]);
  const byteNumbers = new Array(byteCharacters.length);

  for (let i = 0; i < byteCharacters.length; i++) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }

  const byteArray = new Uint8Array(byteNumbers);
  return new Blob([byteArray], { type: mimeType });
}

/**
 * Convert Blob ke base64
 */
export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * Convert Blob ke Object URL untuk display
 */
export function createPhotoUrl(blob: Blob): string {
  return URL.createObjectURL(blob);
}

/**
 * Revoke Object URL (call saat tidak digunakan lagi)
 */
export function revokePhotoUrl(url: string): void {
  URL.revokeObjectURL(url);
}

/**
 * Get photo untuk display (handle blob atau base64)
 */
export async function getDisplayablePhoto(
  business: { photoBlob?: Blob; photo?: string; photoUrl?: string }
): Promise<string | undefined> {
  // Prioritas: server URL > blob > base64
  if (business.photoUrl) {
    return business.photoUrl;
  }

  if (business.photoBlob) {
    return createPhotoUrl(business.photoBlob);
  }

  if (business.photo) {
    return business.photo;
  }

  return undefined;
}
```

#### Expected Results
| Metrik | Base64 | Blob | Penghematan |
|--------|--------|------|-------------|
| 1 MB Photo Storage | 1.33 MB | 1 MB | 25% |
| 20 Photos Total | 26.6 MB | 20 MB | 25% |
| Parse Time | ~50ms | ~5ms | 90% |

---

## FASE 3: ADVANCED FEATURES (Minggu 7-12)

### Objektif
Implementasi fitur advanced untuk skalabilitas dan performa enterprise-grade.

### Timeline

```
MINGGU 7-8              MINGGU 9-10             MINGGU 11-12
════════════════        ════════════════        ════════════════
┌────────────────┐      ┌────────────────┐      ┌────────────────┐
│ 3A: Redis      │      │ 3C: Background │      │ 3E: CDN        │
│     Caching    │      │     Sync       │      │     Integration│
│                │      │                │      │                │
│ 3B: PostGIS    │      │ 3D: Batch      │      │ 3F: Real-time  │
│     Spatial    │      │     API        │      │     Status     │
└────────────────┘      └────────────────┘      └────────────────┘
```

---

### 3A. Redis Caching Layer

**Durasi:** 4 hari
**Kompleksitas:** Medium-Tinggi
**Dampak:** Tinggi

#### Deskripsi
Menambahkan Redis sebagai caching layer untuk API responses.

#### Infrastructure Requirements
```yaml
# docker-compose.yml - tambahkan service
services:
  redis:
    image: redis:7-alpine
    container_name: sigura-redis
    restart: unless-stopped
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    networks:
      - sigura-network
    command: redis-server --appendonly yes

volumes:
  redis_data:
```

#### Dependency Baru
```bash
bun add ioredis
```

#### Implementation Overview

```typescript
// src/lib/redis.ts
import Redis from 'ioredis';

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

export const cache = {
  async get<T>(key: string): Promise<T | null> {
    const data = await redis.get(key);
    return data ? JSON.parse(data) : null;
  },

  async set(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    await redis.setex(key, ttlSeconds, JSON.stringify(value));
  },

  async del(key: string): Promise<void> {
    await redis.del(key);
  },

  async invalidatePattern(pattern: string): Promise<void> {
    const keys = await redis.keys(pattern);
    if (keys.length > 0) {
      await redis.del(...keys);
    }
  },
};
```

---

### 3B. PostGIS Spatial Indexing

**Durasi:** 4 hari
**Kompleksitas:** Tinggi
**Dampak:** Sangat Tinggi

#### Deskripsi
Menggunakan PostGIS untuk query geografis yang efisien.

#### Database Migration

```sql
-- Enable PostGIS extension
CREATE EXTENSION IF NOT EXISTS postgis;

-- Add geometry column ke Business
ALTER TABLE "Business" ADD COLUMN IF NOT EXISTS location geometry(Point, 4326);

-- Populate dari lat/lng existing
UPDATE "Business" SET location = ST_SetSRID(ST_MakePoint(longitude, latitude), 4326);

-- Create spatial index
CREATE INDEX IF NOT EXISTS idx_business_location ON "Business" USING GIST(location);

-- Create spatial index untuk SLS boundaries
ALTER TABLE "SLSBoundary" ADD COLUMN IF NOT EXISTS geometry geometry(Polygon, 4326);
UPDATE "SLSBoundary" SET geometry = ST_GeomFromGeoJSON(geojson::text);
CREATE INDEX IF NOT EXISTS idx_sls_geometry ON "SLSBoundary" USING GIST(geometry);
```

#### Query Optimization

```typescript
// SLS Detection dengan PostGIS (O(log n) vs O(n))
const result = await prisma.$queryRaw`
  SELECT sls_code, sls_name, desa, kecamatan, kabupaten
  FROM "SLSBoundary"
  WHERE ST_Contains(geometry, ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326))
  LIMIT 1
`;

// Viewport query dengan spatial index
const businesses = await prisma.$queryRaw`
  SELECT id, name, category, status, latitude, longitude, photo_url
  FROM "Business"
  WHERE location && ST_MakeEnvelope(${minLng}, ${minLat}, ${maxLng}, ${maxLat}, 4326)
`;
```

---

### 3C. Background Sync (Service Worker)

**Durasi:** 4 hari
**Kompleksitas:** Tinggi
**Dampak:** Tinggi

#### Deskripsi
Implementasi background sync menggunakan Service Worker untuk sync otomatis saat koneksi kembali.

#### Implementation Overview

```typescript
// public/sw.js (Service Worker)
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-businesses') {
    event.waitUntil(syncBusinesses());
  }
});

async function syncBusinesses() {
  // Open IndexedDB
  const db = await openDB('SiguraDB');
  const unsyncedTx = db.transaction('businesses', 'readonly');
  const unsynced = await unsyncedTx.store.index('isSynced').getAll(false);

  // Sync each business
  for (const business of unsynced) {
    try {
      await fetch('/api/businesses', {
        method: 'POST',
        body: JSON.stringify(business),
      });

      // Update as synced
      const updateTx = db.transaction('businesses', 'readwrite');
      await updateTx.store.put({ ...business, isSynced: true });
    } catch (error) {
      console.error('Sync failed:', error);
    }
  }
}
```

---

### 3D. Batch API Endpoints

**Durasi:** 3 hari
**Kompleksitas:** Medium
**Dampak:** Tinggi

#### Deskripsi
API endpoint untuk batch operations (create/update multiple businesses dalam 1 request).

```typescript
// POST /api/businesses/batch
interface BatchRequest {
  operations: Array<{
    action: 'create' | 'update' | 'delete';
    data: Partial<Business>;
  }>;
}

interface BatchResponse {
  success: boolean;
  results: Array<{
    index: number;
    success: boolean;
    id?: string;
    error?: string;
  }>;
}
```

---

### 3E. CDN Integration untuk Photos

**Durasi:** 3 hari
**Kompleksitas:** Medium
**Dampak:** Tinggi

#### Options
1. **Cloudflare R2** - Murah, compatible dengan S3 API
2. **AWS S3 + CloudFront** - Enterprise, reliable
3. **Vercel Blob** - Mudah jika deploy di Vercel

#### Implementation Overview (Cloudflare R2)

```typescript
// src/lib/r2-storage.ts
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';

const r2 = new S3Client({
  region: 'auto',
  endpoint: process.env.R2_ENDPOINT,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
  },
});

export async function uploadToR2(
  buffer: Buffer,
  filename: string
): Promise<string> {
  await r2.send(new PutObjectCommand({
    Bucket: process.env.R2_BUCKET,
    Key: `photos/${filename}`,
    Body: buffer,
    ContentType: 'image/jpeg',
  }));

  return `${process.env.R2_PUBLIC_URL}/photos/${filename}`;
}
```

---

### 3F. Real-time Sync Status

**Durasi:** 2 hari
**Kompleksitas:** Medium
**Dampak:** Medium

#### Deskripsi
UI real-time untuk menampilkan progress sync.

```typescript
// src/components/sync/SyncProgress.tsx
interface SyncProgressProps {
  progress: SyncProgress;
}

export function SyncProgressPanel({ progress }: SyncProgressProps) {
  const percentage = (progress.current / progress.total) * 100;

  return (
    <div className="fixed bottom-4 right-4 bg-white p-4 rounded-lg shadow-lg">
      <div className="flex items-center gap-3">
        <Loader2 className="w-5 h-5 animate-spin text-primary" />
        <div>
          <p className="font-medium">{getPhaseLabel(progress.phase)}</p>
          <p className="text-sm text-gray-500">
            {progress.current} / {progress.total}
          </p>
        </div>
      </div>
      <div className="mt-2 h-2 bg-gray-100 rounded-full overflow-hidden">
        <div
          className="h-full bg-primary transition-all duration-300"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
```

---

## FASE 4: SCALE & POLISH (Minggu 13-24)

### Objektif
Skalabilitas enterprise dan production-ready polish.

### Features

| Feature | Deskripsi | Kompleksitas |
|---------|-----------|--------------|
| GraphQL Migration | Batching, field selection, subscriptions | Tinggi |
| Database Sharding | Horizontal scaling untuk 1M+ records | Sangat Tinggi |
| Multi-region Deployment | Latency optimization per region | Tinggi |
| APM Integration | Monitoring dengan Sentry/Datadog | Medium |
| Load Testing | k6/Artillery testing, optimization | Medium |
| Documentation | API docs, user guide, training | Medium |

---

## TECHNICAL SPECIFICATIONS

### Technology Stack Updates

| Layer | Current | Recommended Addition |
|-------|---------|---------------------|
| Cache | - | Redis 7.x |
| Database | PostgreSQL 14 | + PostGIS 3.x |
| CDN | - | Cloudflare R2 |
| Monitoring | - | Sentry + Grafana |
| Search | - | (Optional) Elasticsearch |

### Performance Targets

```
┌─────────────────────────────────────────────────────────────────────────┐
│                      PERFORMANCE TARGETS                                │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│   API Response Time (P95)                                               │
│   ═══════════════════════                                               │
│   Current:  ████████████████████████████████████████ 800ms              │
│   Target:   ██████████ 100ms                                            │
│                                                                         │
│   Sync Speed (20 businesses)                                            │
│   ══════════════════════════                                            │
│   Current:  ████████████████████████████████████████████████████ 60s    │
│   Target:   ████████████████ 15s                                        │
│                                                                         │
│   IndexedDB Usage (20 photos)                                           │
│   ═══════════════════════════                                           │
│   Current:  ████████████████████████████████████████████████████ 50MB   │
│   Target:   ██████████████████ 15MB                                     │
│                                                                         │
│   Map Load Time                                                         │
│   ═════════════                                                         │
│   Current:  ████████████████████████████████████ 3s                     │
│   Target:   ████████████ 1s                                             │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## RISK ASSESSMENT

### Risk Matrix

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Breaking changes saat migration | Medium | Tinggi | Feature flags, gradual rollout |
| Redis single point of failure | Low | Tinggi | Redis Sentinel/Cluster |
| PostGIS migration data loss | Low | Sangat Tinggi | Backup, staging test |
| Performance regression | Medium | Medium | Automated benchmarking |
| Service worker conflicts | Medium | Medium | Version management |

### Rollback Strategy

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        ROLLBACK STRATEGY                                │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│   1. Feature Flags                                                      │
│      ─────────────                                                      │
│      Setiap optimasi di-wrap dengan feature flag                       │
│      Bisa disable tanpa redeploy                                        │
│                                                                         │
│   2. Database Migrations                                                │
│      ───────────────────                                                │
│      Semua migration reversible                                         │
│      Down migration script tersedia                                     │
│                                                                         │
│   3. Docker Image Tags                                                  │
│      ─────────────────                                                  │
│      Setiap release di-tag                                              │
│      Rollback = deploy tag sebelumnya                                   │
│                                                                         │
│   4. Data Backup                                                        │
│      ───────────                                                        │
│      Daily automated backup                                             │
│      Point-in-time recovery                                             │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## RESOURCE REQUIREMENTS

### Development Resources

| Fase | Durasi | Effort (person-days) |
|------|--------|---------------------|
| Fase 1: Quick Wins | 2 minggu | 10 days |
| Fase 2: Core | 4 minggu | 20 days |
| Fase 3: Advanced | 6 minggu | 30 days |
| Fase 4: Scale | 12 minggu | 40 days |
| **Total** | **24 minggu** | **100 days** |

### Infrastructure Costs (Monthly Estimate)

| Service | Current | With Optimizations |
|---------|---------|-------------------|
| Server (VPS) | $20 | $40 (+ Redis) |
| Database | $0 (included) | $20 (PostGIS) |
| CDN/Storage | $0 | $10 (R2) |
| Monitoring | $0 | $20 (Sentry) |
| **Total** | **$20/month** | **$90/month** |

---

## SUCCESS METRICS

### Checkpoints

#### End of Fase 1 (Minggu 2)
- [ ] Lighthouse Performance Score > 75
- [ ] Photo size reduced by 70%
- [ ] Cache hit rate > 50%

#### End of Fase 2 (Minggu 6)
- [ ] Sync speed improved by 50%
- [ ] API P95 latency < 300ms
- [ ] Zero sync failures in testing

#### End of Fase 3 (Minggu 12)
- [ ] API P95 latency < 150ms
- [ ] Background sync operational
- [ ] CDN serving all photos

#### End of Fase 4 (Minggu 24)
- [ ] API P95 latency < 100ms
- [ ] Support 100k+ businesses
- [ ] 99.9% uptime achieved

---

## MONITORING & ALERTING

### Key Metrics to Track

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        MONITORING DASHBOARD                             │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│   ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐        │
│   │ API Latency     │  │ Error Rate      │  │ Cache Hit Rate  │        │
│   │     P50: 45ms   │  │     0.1%        │  │     78%         │        │
│   │     P95: 120ms  │  │                 │  │                 │        │
│   │     P99: 250ms  │  │                 │  │                 │        │
│   └─────────────────┘  └─────────────────┘  └─────────────────┘        │
│                                                                         │
│   ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐        │
│   │ Sync Queue      │  │ Active Users    │  │ Storage Usage   │        │
│   │     Pending: 5  │  │     124         │  │     45 GB       │        │
│   │     Failed: 0   │  │                 │  │                 │        │
│   └─────────────────┘  └─────────────────┘  └─────────────────┘        │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

### Alert Thresholds

| Metric | Warning | Critical |
|--------|---------|----------|
| API P95 Latency | > 300ms | > 500ms |
| Error Rate | > 1% | > 5% |
| Cache Hit Rate | < 60% | < 40% |
| Sync Failure Rate | > 5% | > 20% |
| Disk Usage | > 80% | > 95% |

---

## APPENDIX

### A. Dependency Updates Required

```json
{
  "dependencies": {
    "@tanstack/react-virtual": "^3.x",
    "ioredis": "^5.x",
    "@aws-sdk/client-s3": "^3.x"
  },
  "devDependencies": {
    "@types/node": "^20.x"
  }
}
```

### B. Environment Variables

```bash
# Redis
REDIS_URL=redis://localhost:6379

# R2/S3 Storage
R2_ENDPOINT=https://xxx.r2.cloudflarestorage.com
R2_ACCESS_KEY_ID=xxx
R2_SECRET_ACCESS_KEY=xxx
R2_BUCKET=sigura-photos
R2_PUBLIC_URL=https://photos.sigura.id

# Feature Flags
FEATURE_PARALLEL_SYNC=true
FEATURE_REDIS_CACHE=true
FEATURE_POSTGIS=false
```

### C. Git Branch Strategy

```
main
  │
  ├── develop
  │     │
  │     ├── feature/phase-1-cache-headers
  │     ├── feature/phase-1-lazy-loading
  │     ├── feature/phase-1-compression
  │     │
  │     ├── feature/phase-2-parallel-sync
  │     ├── feature/phase-2-normalized-state
  │     └── ...
  │
  └── release/v2.0.0
```

---

*Dokumen ini adalah living document dan akan diperbarui sesuai progress pengembangan.*

**Versi:** 1.0
**Tanggal:** Januari 2026
**Author:** Development Team
