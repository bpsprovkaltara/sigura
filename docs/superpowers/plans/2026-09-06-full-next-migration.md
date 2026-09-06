# SIGURA Full Next.js Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mengonsolidasikan SIGURA menjadi satu aplikasi Next.js self-hosted yang mempertahankan seluruh kontrak GIS, invariant domain, dan boundary keamanan, lalu merapikan kode ke arsitektur berlapis yang dijaga lint.

**Architecture:** Migrasi memakai strangler route per domain: route Next yang spesifik mengambil alih endpoint dari catch-all proxy, sementara NestJS melayani endpoint yang belum dipindah. Domain dan repository dipindahkan ke struktur final; NestJS baru dihapus setelah contract parity, integration PostGIS, observasi produksi, dan benchmark import lulus.

**Tech Stack:** Next.js 16.3.3, React 19.2.8, Node.js >=20.19.0 <21, pnpm 10.30.0, TypeScript strict, Vitest 4.1.8, Prisma 5.22 lalu 7.8, NextAuth v4 lalu Auth.js v5, PostgreSQL 14 + PostGIS 3.5, Redis 7, Zod 4, MapLibre, Dexie.

## Global Constraints

- Ikuti desain `docs/superpowers/specs/2026-09-06-full-next-architecture-design.md` dan invariant `AGENTS.md`.
- Kerjakan satu task sebagai satu PR/sesi; jangan menggabungkan dua task migrasi besar.
- Jangan commit, push, merge, deploy, atau menjalankan migrasi tanpa persetujuan eksplisit pemilik.
- Pertahankan Next.js 16.3.3 dan React 19.2.8 selama pemindahan NestJS.
- Pertahankan Prisma 5.22 dan NextAuth v4 sampai NestJS sudah dipensiunkan.
- Gunakan runtime Node.js untuk semua Route Handler GIS; jangan gunakan Edge runtime.
- Pertahankan URL browser `/api/gis/**` sampai akhir.
- Pisahkan session internal `/api/gis/**` dari API-key eksternal `/api/external/v1/gis/**`; tidak ada fallback antar-credential.
- Batas upload tetap 20 MiB per file dan 50 MiB total paket polygon.
- Semua query PostGIS berada di `src/infrastructure/database/repositories/spatial/` dan tetap parameterized.
- Semua migrasi schema bersifat aditif dan diuji pada database PostGIS disposable.
- Target coverage kode baru/berubah minimal 80% lines/functions/statements; laporkan pengecualian secara jujur.
- Setiap task berakhir dengan `pnpm lint`, `pnpm type-check`, test terfokus, dan `pnpm build` bila menyentuh boundary Next/deploy.
- Commit pada langkah akhir setiap task hanya boleh dijalankan setelah pemilik memberi otorisasi commit untuk task tersebut.

---

## Urutan dan gerbang fase

| Fase | Task | Hasil yang harus tersedia sebelum lanjut |
|---|---:|---|
| Baseline | 0 | Diff lokal terverifikasi dan menjadi checkpoint yang dapat dipulihkan |
| Toolchain | 1–2 | pnpm/Node/Vitest/CI hijau tanpa mengubah perilaku aplikasi |
| Boundary | 3–4 | Pagar lint, error map, auth adapter, dan manifest kontrak aktif |
| Strangler | 5–9 | Area, Wilkerstat, dan tematik berjalan di route Next dengan parity |
| Eksternal | 10 | API eksternal berversi dan seluruh konsumennya dialihkan |
| Retirement | 11 | Tidak ada trafik ke Nest selama tujuh hari; service dapat dihapus |
| Upgrade | 12–13 | Prisma 7.8 dan Auth.js v5 stabil pada backend tunggal |
| Refactor web | 14–15 | `src/modules` habis dipetakan dan data awal memakai Server Component |
| Release | 16 | Build/deploy tunggal, benchmark, runbook, dan smoke produksi lulus |

Jika satu gerbang gagal, hentikan fase. Kembalikan route terdampak ke proxy pada
rilis aplikasi sebelumnya; jangan memperbaiki kegagalan dengan melemahkan auth,
validasi, transaction, readiness, atau test.

---

### Task 0: Bekukan baseline perubahan lokal

**Files:**
- Review: `AGENTS.md`
- Review: `CLAUDE.md`
- Review: `docs/README.md`
- Review: `eslint.config.mjs`
- Review: `next.config.ts`
- Review: `package.json`
- Review: `bun.lock`
- Review deletion: `LAPORAN_PENGEMBANGAN_2026.md`
- Review deletion: `plans/ARSITEKTUR_SIGURA_V2.md`

**Interfaces:**
- Consumes: working tree aktif per 2026-09-06.
- Produces: baseline Next 16.3.3/React 19.2.8 yang dapat dibedakan dari migrasi full Next.

- [ ] **Step 1: Rekam scope tanpa mengubah file**

Run: `rtk git status --short && rtk git diff --stat && rtk git diff --check`

Expected: hanya file baseline yang telah direview dan artefak lokal
`.codegraph/`, `.claude/`, backup `AGENTS.md`, serta `specs/` yang memang belum
ditrack; `git diff --check` exit 0.

- [ ] **Step 2: Jalankan gerbang baseline web**

Run:

```bash
rtk bun test tests/project-structure.test.ts src/modules/submissions/export.test.ts src/modules/submissions/format-answer.test.ts src/modules/submissions/schema.test.ts src/modules/forms/palette.test.ts src/modules/forms/areas.test.ts src/lib/outbox-policy.test.ts src/lib/rate-limit.test.ts src/lib/legacy-api.test.ts src/lib/role-home.test.ts src/proxy.test.ts
rtk bun run lint
rtk bunx tsc --noEmit
rtk bun run build
```

Expected: 45 test lulus, lint 0 error, typecheck exit 0, build menghasilkan 33
static/dynamic route tanpa error.

- [ ] **Step 3: Jalankan gerbang GIS yang tidak memerlukan DB**

Run: `rtk bun run --cwd services/gis typecheck`

Expected: exit 0. Catat bahwa integration suite memerlukan database disposable
dan tidak boleh diarahkan ke database development/production.

- [ ] **Step 4: Buat checkpoint hanya setelah otorisasi commit**

```bash
rtk git add AGENTS.md CLAUDE.md docs/README.md eslint.config.mjs next.config.ts package.json bun.lock LAPORAN_PENGEMBANGAN_2026.md plans/ARSITEKTUR_SIGURA_V2.md
rtk git commit -m "chore: stabilize sigura baseline"
```

Expected: satu commit baseline; artefak lokal yang tidak terkait tetap untracked.

---

### Task 1: Migrasikan package manager dan runtime ke pnpm + Node

**Files:**
- Create: `pnpm-workspace.yaml`
- Create: `.node-version`
- Modify: `package.json`
- Modify: `services/gis/package.json`
- Modify: `Dockerfile`
- Modify: `services/gis/Dockerfile`
- Modify: `scripts/docker-entrypoint.sh`
- Modify: `.github/workflows/deploy.yml`
- Delete: `bun.lock`
- Create: `pnpm-lock.yaml`

**Interfaces:**
- Consumes: baseline Task 0.
- Produces: script seragam `dev`, `build`, `start`, `lint`, `type-check`, `test`; pnpm workspace yang masih memuat `services/gis` selama strangler.

- [ ] **Step 1: Nyatakan workspace dan versi package manager**

Create `pnpm-workspace.yaml`:

```yaml
packages:
  - services/gis
```

Create `.node-version` dengan isi `20.19.0` dan tambahkan ke `package.json`:

```json
"engines": { "node": ">=20.19.0 <21" }
```

Tambahkan ke `package.json`:

```json
"packageManager": "pnpm@10.30.0+sha512.2b5753de015d480eeb88f5b5b61e0051f05b4301808a82ec8b840c9d2adf7748eb352c83f5c1593ca703ff1017295bc3fdd3119abb9686efc96b9fcb18200937"
```

Hapus field `workspaces`; workspace hanya didefinisikan oleh
`pnpm-workspace.yaml`.

- [ ] **Step 2: Seragamkan script root**

Ganti script runtime root menjadi:

```json
{
  "dev": "next dev",
  "dev:gis": "pnpm --filter sigura-gis dev",
  "dev:all": "concurrently -k -n web,gis -c blue,green \"next dev\" \"pnpm --filter sigura-gis dev\"",
  "build": "prisma generate && next build",
  "start": "next start",
  "lint": "eslint",
  "type-check": "tsc --noEmit",
  "db:seed": "tsx prisma/seed.ts",
  "setup:postgis": "tsx scripts/setup-postgis.ts",
  "test:detect": "tsx scripts/test-detect-area.ts",
  "retire:v1": "tsx scripts/retire-v1.ts",
  "test:db": "tsx scripts/test-db.ts",
  "create:admin": "tsx scripts/create-admin.ts",
  "seed:bps-users": "tsx scripts/seed-bps-users.ts"
}
```

Tambahkan `tsx: ^4.21.0` sebagai devDependency. Pertahankan alias script GIS
sampai Task 11.

- [ ] **Step 3: Hapus penggunaan global Bun di GIS sementara**

Ubah `services/gis/package.json`:

```json
{
  "dev": "tsx watch src/main.ts",
  "start": "tsx src/main.ts",
  "type-check": "tsc --noEmit",
  "prisma:generate": "prisma generate --schema=../../prisma/schema.prisma"
}
```

Test script diisi pada Task 2 agar perubahan runner terpisah dari runtime.

- [ ] **Step 4: Konversi pemanggilan script dan Docker ke Corepack/pnpm**

Gunakan `node:20.19-alpine` untuk deps, builder, dan runner. Aktifkan Corepack,
jalankan `pnpm install --frozen-lockfile`, `pnpm exec prisma generate`, dan
`pnpm build`. Command standalone menjadi:

```dockerfile
CMD ["node", "server.js"]
```

Ganti setiap `bunx prisma` dengan `pnpm exec prisma` dan setiap `bun
./scripts/*.ts` dengan `pnpm exec tsx ./scripts/*.ts` di entrypoint/deploy.

- [ ] **Step 5: Buat lockfile tunggal dari deklarasi yang sama**

Run:

```bash
rtk pnpm install --lockfile-only
rtk pnpm install --frozen-lockfile
rtk pnpm type-check
rtk pnpm build
```

Expected: `pnpm-lock.yaml` tercipta, `bun.lock` terhapus, hanya satu lockfile,
typecheck dan build exit 0.

- [ ] **Step 6: Commit setelah otorisasi**

```bash
rtk git add .node-version package.json pnpm-workspace.yaml pnpm-lock.yaml services/gis/package.json Dockerfile services/gis/Dockerfile scripts/docker-entrypoint.sh .github/workflows/deploy.yml
rtk git add -u bun.lock
rtk git commit -m "build: migrate sigura to pnpm and node"
```

---

### Task 2: Hidupkan Vitest dan CI verifikasi

**Files:**
- Create: `vitest.config.ts`
- Create: `vitest.integration.config.ts`
- Modify: `package.json`
- Modify: `services/gis/package.json`
- Modify: `services/gis/test/setup-integration-db.ts`
- Modify: all `*.test.ts` and `*.spec.ts` imports from `bun:test`
- Create: `.github/workflows/ci.yml`

**Interfaces:**
- Consumes: pnpm/Node Task 1.
- Produces: suite unit default tanpa DB dan suite integration eksplisit pada PostGIS disposable.

- [ ] **Step 1: Tambahkan runner yang dipin**

Tambahkan devDependencies:

```json
{
  "vitest": "4.1.8",
  "@vitest/coverage-v8": "4.1.8"
}
```

Tambahkan script:

```json
{
  "test": "vitest run",
  "test:watch": "vitest",
  "test:coverage": "vitest run --coverage",
  "test:integration:setup": "tsx services/gis/test/setup-integration-db.ts",
  "test:integration": "pnpm test:integration:setup && vitest run --config vitest.integration.config.ts",
  "test:e2e": "pnpm test:integration:setup && vitest run --config vitest.integration.config.ts services/gis/src/wilkerstat/wilkerstat.controller.e2e.spec.ts"
}
```

- [ ] **Step 2: Pisahkan unit dan integration config**

Create `vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "tests/**/*.test.ts", "services/gis/src/**/*.spec.ts"],
    exclude: ["**/*.integration.spec.ts", "**/*.e2e.spec.ts"],
    coverage: {
      provider: "v8",
      thresholds: { lines: 80, functions: 80, statements: 80 },
    },
  },
});
```

Create `vitest.integration.config.ts`:

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  esbuild: { tsconfigRaw: { compilerOptions: { experimentalDecorators: true } } },
  test: {
    environment: "node",
    include: ["services/gis/src/**/*.integration.spec.ts", "services/gis/src/**/*.e2e.spec.ts"],
    sequence: { concurrent: false },
    testTimeout: 120_000,
    hookTimeout: 120_000,
  },
});
```

- [ ] **Step 3: Konversi test dan setup dari Bun API**

Ganti import runner menjadi:

```ts
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
```

Ganti `mock(...)` dengan `vi.fn(...)`. Di setup database, ganti
`Bun.spawnSync` dengan:

```ts
import { spawnSync } from "node:child_process";

const result = spawnSync(command.args[0], command.args.slice(1), {
  cwd: repositoryRoot,
  env: { ...process.env, DATABASE_URL: command.databaseUrl },
  stdio: "inherit",
});
if (result.status !== 0) {
  throw new Error(`Gagal menyiapkan database integration test (exit ${result.status})`);
}
```

- [ ] **Step 4: Tambahkan CI verifikasi, terpisah dari deploy**

`.github/workflows/ci.yml` harus menjalankan pada pull request dan push:

```yaml
- run: corepack enable
- run: pnpm install --frozen-lockfile
- run: pnpm lint
- run: pnpm type-check
- run: pnpm test
- run: pnpm build
```

Tambahkan job integration dengan service PostGIS disposable dan
`DATABASE_URL` khusus CI; jalankan `pnpm test:integration`. Deploy harus
bergantung pada CI hijau atau tetap manual sampai proteksi branch tersedia.

- [ ] **Step 5: Verifikasi unit dan integration secara terpisah**

Run:

```bash
rtk pnpm test
rtk pnpm test:coverage
rtk pnpm test:integration
rtk pnpm lint
rtk pnpm type-check
rtk pnpm build
```

Expected: unit tidak mencoba `localhost:5433`; integration menyiapkan DB
disposable; decorator Nest dapat dimuat Vitest; semua command exit 0.

- [ ] **Step 6: Commit setelah otorisasi**

```bash
rtk git add package.json pnpm-lock.yaml vitest.config.ts vitest.integration.config.ts services/gis .github/workflows/ci.yml
rtk git commit -m "test: establish sigura verification suites"
```

---

### Task 3: Terapkan struktur kanonik dan pagar dependency

**Files:**
- Create: `docs/refactor/ARCHITECTURE.md`
- Modify: `docs/README.md`
- Modify: `AGENTS.md`
- Replace: `eslint.config.mjs`
- Create: `eslint.legacy-allowlist.mjs`
- Create: `tests/architecture/legacy-allowlist.test.ts`

**Interfaces:**
- Consumes: konfigurasi rujukan `../suaraku/eslint.config.mjs` dan `../suaraku/eslint.legacy-allowlist.mjs`.
- Produces: arah dependency yang machine-enforced dan angka utang awal yang tidak dapat naik diam-diam.

- [ ] **Step 1: Salin konfigurasi rujukan, lalu sesuaikan hanya path SIGURA**

Aturan wajib `error`:

```js
const LAYER_RULES = {
  core: ["@/generated/**", "@/infrastructure/**", "@/application/**", "next", "next/*", "next-auth*", "@prisma/client", "react", "react-dom"],
  app: ["@/infrastructure/database/**", "@/generated/**", "@/core/use-cases/**"],
  presentation: ["@/infrastructure/**", "@/core/use-cases/**"],
};
```

Pertahankan `escapeGlob()` dari suaraku, `allowTypeImports` untuk entity type,
`max-lines` 600, dan pengecualian permanen hanya untuk generated/shadcn.

- [ ] **Step 2: Inventarisasi seluruh pelanggaran saat ini**

Masukkan setiap path yang sudah melanggar ke array bernama menurut aturan dan
set `*_MAX` sama dengan panjang aktual. Test berikut wajib gagal jika daftar
melewati batas:

```ts
import { describe, expect, test } from "vitest";
import * as allowlist from "../../eslint.legacy-allowlist.mjs";

describe("legacy architecture allowlist", () => {
  for (const [name, value] of Object.entries(allowlist)) {
    if (!name.endsWith("_ALLOWLIST")) continue;
    const max = allowlist[name.replace("_ALLOWLIST", "_MAX") as keyof typeof allowlist];
    test(`${name} tidak melebihi pagar`, () => expect((value as string[]).length).toBeLessThanOrEqual(max as number));
  }
});
```

- [ ] **Step 3: Dokumentasikan struktur final dan pengecualian sementara**

`ARCHITECTURE.md` harus memuat diagram dependency, tanggung jawab setiap
folder, aturan Server Component/Action/Route Handler, lokasi raw SQL, trust
boundary internal/eksternal, dan cara menurunkan allowlist.

- [ ] **Step 4: Verifikasi pagar tanpa memindah kode**

Run: `rtk pnpm lint && rtk pnpm test tests/architecture/legacy-allowlist.test.ts && rtk pnpm type-check`

Expected: exit 0 dan nilai MAX awal tercatat di diff.

- [ ] **Step 5: Commit setelah otorisasi**

```bash
rtk git add eslint.config.mjs eslint.legacy-allowlist.mjs tests/architecture docs/refactor/ARCHITECTURE.md docs/README.md AGENTS.md
rtk git commit -m "chore: enforce sigura architecture boundaries"
```

---

### Task 4: Bangun shared kernel, HTTP error mapping, dan auth adapter

**Files:**
- Create: `src/shared-kernel/error-code.ts`
- Create: `src/shared-kernel/result.ts`
- Create: `src/core/errors/app-error.ts`
- Create: `src/interface-adapters/http/error-response.ts`
- Create: `src/interface-adapters/http/with-error-mapping.ts`
- Create: `src/infrastructure/auth/require-internal-user.ts`
- Create: `src/infrastructure/auth/require-api-client.ts`
- Create: `src/application/policies/gis-access.ts`
- Test: adjacent `*.test.ts` files for every module above

**Interfaces:**
- Produces: `AppError`, `withErrorMapping()`, `requireInternalUser()`, `requireApiClient()`, `requireGisRead()`, dan `requireGisAdmin()`.

- [ ] **Step 1: Tulis kontrak error yang bebas framework**

```ts
export type ErrorCode =
  | "VALIDATION"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "PAYLOAD_TOO_LARGE"
  | "INTERNAL";

export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
  }
}
```

Test wajib membuktikan pemetaan 400/401/403/404/409/413/500 dan bahwa response
500 tidak memuat stack atau pesan database.

- [ ] **Step 2: Implementasikan wrapper HTTP tunggal**

```ts
export type RouteOperation = (request: Request) => Promise<Response>;

export function withErrorMapping(operation: RouteOperation): RouteOperation {
  return async (request) => {
    try {
      return await operation(request);
    } catch (error) {
      return toErrorResponse(error);
    }
  };
}
```

- [ ] **Step 3: Implementasikan identity internal dan eksternal terpisah**

```ts
export interface InternalActor { id: string; role: "ADMIN" | "SUPERVISOR" | "ENUMERATOR" }
export interface ApiActor { id: string; name: string }

export async function requireInternalUser(): Promise<InternalActor>;
export async function requireApiClient(request: Request): Promise<ApiActor>;
```

`requireInternalUser` memakai session NextAuth v4 pada fase ini.
`requireApiClient` membaca tepat satu `X-API-Key`, SHA-256 hash, dan query
`ApiClient.isActive`. Keduanya fail-closed jika konfigurasi/credential kosong.

- [ ] **Step 4: Definisikan policy tanpa fallback credential**

```ts
export const requireGisRead = requireInternalUser;
export async function requireGisAdmin(): Promise<InternalActor> {
  const actor = await requireInternalUser();
  if (actor.role !== "ADMIN") throw new AppError("FORBIDDEN", "Operasi ini membutuhkan ADMIN");
  return actor;
}
```

Adapter eksternal memanggil `requireApiClient` langsung; jangan memasukkannya
ke `requireGisRead`.

- [ ] **Step 5: Jalankan test keamanan**

Run: `rtk pnpm test src/interface-adapters/http src/infrastructure/auth src/application/policies`

Expected: test 401 tanpa credential, 403 role salah, API key nonaktif, serta
redaksi 500 lulus; coverage target tercapai.

- [ ] **Step 6: Commit setelah otorisasi**

```bash
rtk git add src/shared-kernel src/core/errors src/interface-adapters/http src/infrastructure/auth src/application/policies
rtk git commit -m "feat: add framework-neutral http and auth boundaries"
```

---

### Task 5: Bekukan manifest kontrak GIS dan pindahkan Area

**Files:**
- Create: `src/shared/contracts/gis/endpoint-manifest.ts`
- Create: `src/core/entities/area.ts`
- Create: `src/core/repositories/area-repository.ts`
- Create: `src/core/use-cases/areas/list-areas.ts`
- Create: `src/core/use-cases/areas/list-areas-page.ts`
- Create: `src/core/use-cases/areas/get-area-geojson.ts`
- Create: `src/infrastructure/database/repositories/spatial/prisma-area-repository.ts`
- Create: `src/application/composition/areas.ts`
- Create: `src/app/api/gis/areas/route.ts`
- Create: `src/app/api/gis/areas/list/route.ts`
- Create: `src/app/api/gis/areas/geojson/route.ts`
- Test: `tests/contracts/gis/areas.contract.test.ts`
- Test: `tests/integration/areas.repository.integration.test.ts`

**Interfaces:**
- Produces: `AreaRepository`, `listAreas`, `listAreasPage`, `getAreaGeoJson`; tiga route Next mengambil alih tiga route Nest spesifik.

- [ ] **Step 1: Nyatakan port repository**

```ts
export interface AreaRepository {
  findVersion(code: string): Promise<{ id: string; status: string } | null>;
  list(input: { versionId: string; level: AreaLevel; parentCode?: string }): Promise<AreaRow[]>;
  listPage(input: AreaPageQuery & { versionId: string }): Promise<{ rows: AreaRow[]; total: number }>;
  geojson(input: { versionId: string; level: AreaLevel; parentCode?: string }): Promise<AreaFeatureCollection>;
}
```

Pindahkan raw GeoJSON SQL dari `AreasService` hanya ke repository spasial.

- [ ] **Step 2: Tulis contract test sebelum route Next**

Untuk ketiga endpoint, assert: 401 tanpa session; 400 version/level/page salah;
404 version tidak ada; payload sukses; `pageSize` maksimum 200; `Cache-Control:
public, max-age=31536000, immutable` untuk versi final dan `no-store` untuk DRAFT.

- [ ] **Step 3: Implementasikan route tipis**

Setiap file route memuat:

```ts
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withErrorMapping(async (request) => {
  await requireGisRead();
  const result = await areas().list(parseAreaQuery(new URL(request.url).searchParams));
  return Response.json(result);
});
```

Route GeoJSON menambahkan cache header dari hasil use case.

- [ ] **Step 4: Buktikan route spesifik mengalahkan proxy**

Run:

```bash
rtk pnpm test tests/contracts/gis/areas.contract.test.ts
rtk pnpm test:integration -- tests/integration/areas.repository.integration.test.ts
rtk pnpm build
```

Expected: route build menampilkan `/api/gis/areas`, `/list`, `/geojson`; test
tidak memerlukan container Nest untuk sukses.

- [ ] **Step 5: Smoke UI peta dan master wilayah**

Jalankan web + GIS, buka peta tematik dan master Wilkerstat, lalu matikan GIS.
Tiga request Area harus tetap 200; endpoint Wilkerstat/tematik yang belum
dipindah tetap gagal sehingga batas strangler terbukti jelas.

- [ ] **Step 6: Turunkan allowlist dan commit setelah otorisasi**

```bash
rtk git add src/core src/infrastructure/database/repositories/spatial src/application/composition/areas.ts src/app/api/gis/areas tests eslint.legacy-allowlist.mjs
rtk git commit -m "feat: migrate area api to next"
```

---

### Task 6: Pindahkan aturan murni dan parser Wilkerstat

**Files:**
- Move: `services/gis/src/wilkerstat/levels.ts` → `src/core/entities/wilkerstat/levels.ts`
- Move: `wilkerstat-version-code.ts` → `src/core/services/wilkerstat/version-code.ts`
- Move pure readiness evaluation → `src/core/services/wilkerstat/evaluate-readiness.ts`
- Move: `wilkerstat.types.ts` → `src/core/entities/wilkerstat/types.ts`
- Move: `wilkerstat-datasets.ts` → `src/core/services/wilkerstat/datasets.ts`
- Move parsers: `wilkerstat-master.parser.ts`, `wilkerstat-polygon.parser.ts` → `src/infrastructure/import/wilkerstat/`
- Move limits: `wilkerstat-input-limits.ts` → `src/interface-adapters/http/multipart/wilkerstat-limits.ts`
- Move adjacent unit tests with their subjects

**Interfaces:**
- Produces: pure `parseVersionCode`, `evaluateReadiness`, dataset definitions; infrastructure parsers returning framework-neutral values and throwing `AppError`.

- [ ] **Step 1: Tulis characterization tests dengan fixture nyata**

Pertahankan semua assertion saat ini: semester `YYYY.S`/`YYYY_S`, lima
kabupaten, code length, duplicate, hash order-independent, MFD/MSUBSLS/MBS,
polygon closure, geometry type, readiness, warning, dan blocker.

- [ ] **Step 2: Hilangkan seluruh import Nest dari kode yang dipindah**

Contoh perubahan parser:

```ts
if (!match) {
  throw new AppError("VALIDATION", `Kode versi "${value}" tidak valid`);
}
```

Core tidak mengimpor Prisma enum; buat union literal domain dan mapper di
infrastructure bila bentuk DB diperlukan.

- [ ] **Step 3: Jalankan unit tests sebelum dan sesudah setiap move**

Run: `rtk pnpm test src/core/services/wilkerstat src/infrastructure/import/wilkerstat src/interface-adapters/http/multipart`

Expected: assertion count dan fixture nyata sama; tidak ada import
`@nestjs/*`, `@prisma/client`, atau `next*` di `src/core/**`.

- [ ] **Step 4: Perbarui import Nest sementara**

Controller/service Nest yang belum dipindah boleh mengimpor pure function dari
lokasi baru melalui path relatif yang tervalidasi TypeScript. Ia menangkap
`AppError` melalui filter sementara atau service wrapper; jangan menduplikasi
fungsi lama.

- [ ] **Step 5: Commit setelah otorisasi**

```bash
rtk git add src/core src/infrastructure/import src/interface-adapters/http/multipart services/gis/src eslint.legacy-allowlist.mjs
rtk git commit -m "refactor: extract wilkerstat rules from nest"
```

---

### Task 7: Pindahkan repository dan use case Wilkerstat

**Files:**
- Create: `src/core/repositories/wilkerstat-repository.ts`
- Create: `src/core/use-cases/wilkerstat/*.ts`
- Create: `src/infrastructure/database/repositories/spatial/prisma-wilkerstat-repository.ts`
- Move: lock/staging/province SQL into `src/infrastructure/database/repositories/spatial/wilkerstat/`
- Create: `src/application/composition/wilkerstat.ts`
- Move: `wilkerstat-registry.integration.spec.ts` → `tests/integration/wilkerstat.repository.integration.test.ts`

**Interfaces:**
- Produces: `listVersions`, `createVersion`, `cancelVersion`, `getReadiness`, `importMaster`, `listMasterRows`, `listMasterBatches`, `downloadSourceFile`, `importPolygonPackage`, `getPolygonStatus`, `getPolygonPreview`, `releaseVersion`, `rollbackVersion`.

- [ ] **Step 1: Definisikan port transaksi yang diperlukan use case**

```ts
export interface WilkerstatRepository {
  transaction<T>(work: (tx: WilkerstatTransaction) => Promise<T>): Promise<T>;
  tryAcquireLock(tx: WilkerstatTransaction): Promise<boolean>;
  findVersionByCode(code: string, tx?: WilkerstatTransaction): Promise<WilkerstatVersion | null>;
  findOpenDraft(tx?: WilkerstatTransaction): Promise<WilkerstatVersion | null>;
  listVersions(): Promise<WilkerstatVersion[]>;
  createVersion(input: NewWilkerstatVersion): Promise<WilkerstatVersion>;
  cancelVersion(versionId: string, tx: WilkerstatTransaction): Promise<WilkerstatVersion>;
  findCurrentBatch(input: BatchSlot, tx?: WilkerstatTransaction): Promise<ImportBatch | null>;
  supersedeCurrentBatch(input: BatchSlot, tx: WilkerstatTransaction): Promise<void>;
  createMasterBatch(input: NewMasterBatch, tx: WilkerstatTransaction): Promise<ImportBatch>;
  createPolygonBatch(input: NewPolygonBatch, tx: WilkerstatTransaction): Promise<ImportBatch>;
  listMasterRows(input: MasterRowQuery): Promise<MasterRowsPage>;
  listBatches(input: BatchSlot): Promise<ImportBatch[]>;
  findSourceFile(batchId: string, fileId: string): Promise<SourceFile | null>;
  saveMasterRows(batchId: string, rows: MasterRow[], tx: WilkerstatTransaction): Promise<void>;
  savePolygonFeatures(batchId: string, rows: PolygonFeature[], tx: WilkerstatTransaction): Promise<void>;
  polygonStatus(input: PolygonSlot): Promise<ImportBatch | null>;
  polygonPreview(input: PolygonPreviewQuery): Promise<GeoJsonFeatureCollection>;
  listReadinessBatches(versionId: string): Promise<BatchFacts[]>;
  materializeAreas(input: MaterializeAreasInput, tx: WilkerstatTransaction): Promise<Record<string, number>>;
  writeCorrespondences(input: CorrespondenceInput, tx: WilkerstatTransaction): Promise<number>;
  activateVersion(versionId: string, tx: WilkerstatTransaction): Promise<void>;
  archiveActiveVersion(tx: WilkerstatTransaction): Promise<WilkerstatVersion | null>;
}
```

`WilkerstatTransaction` adalah context opaque milik adapter repository. Seluruh
type input/output pada signature di atas didefinisikan di
`src/core/entities/wilkerstat/types.ts`; port tidak mengekspos `$queryRaw`,
`PrismaClient`, atau generated Prisma type.

- [ ] **Step 2: Pindahkan satu alur per test cycle**

Urutan cycle: version lifecycle → master registry → polygon → readiness →
release/rollback. Untuk setiap cycle, tulis test use case dengan fake repository,
jalankan merah, implementasikan minimal, lalu jalankan hijau.

- [ ] **Step 3: Pertahankan transaksi dan locking**

Integration test wajib membuktikan:

- hanya satu DRAFT;
- reimport menandai batch lama superseded;
- dua import/release bersamaan menghasilkan satu 409-equivalent conflict;
- release melakukan staging/swap atomik;
- kegagalan geometry validation tidak mengubah versi ACTIVE;
- rollback hanya mengaktifkan snapshot ARCHIVED yang usable;
- source file superseded menghasilkan `GONE`.

- [ ] **Step 4: Verifikasi pada PostGIS disposable**

Run: `rtk pnpm test:integration -- tests/integration/wilkerstat.repository.integration.test.ts`

Expected: schema dibuat pada database disposable, seluruh assertion transaksi
dan index lulus, database development tidak berubah.

- [ ] **Step 5: Commit setelah otorisasi**

```bash
rtk git add src/core/repositories src/core/use-cases/wilkerstat src/infrastructure/database/repositories/spatial/wilkerstat src/application/composition/wilkerstat.ts tests/integration services/gis/src eslint.legacy-allowlist.mjs
rtk git commit -m "refactor: extract wilkerstat use cases and repositories"
```

---

### Task 8: Gantikan seluruh endpoint Wilkerstat dengan Route Handler Next

**Files:**
- Create routes under: `src/app/api/gis/versions/`
- Create routes under: `src/app/api/gis/wilkerstat/`
- Create: `src/shared/validations/gis/wilkerstat.ts`
- Create: `src/interface-adapters/http/multipart/read-upload.ts`
- Test: `tests/contracts/gis/wilkerstat.contract.test.ts`
- Test: `tests/e2e/wilkerstat.next-route.e2e.test.ts`

**Interfaces:**
- Consumes: use cases Task 7, auth/error Task 4.
- Produces: parity untuk 13 endpoint Wilkerstat yang saat ini ada di Nest.

- [ ] **Step 1: Implementasikan parser multipart berlimit**

```ts
export async function readUpload(
  request: Request,
  options: { fields: readonly string[]; maxFileBytes: number; maxTotalBytes: number },
): Promise<Record<string, File | undefined>>;
```

Sebelum `formData()`, tolak content type non-multipart dan `Content-Length`
di atas total. Setelah parsing, tolak field asing, jumlah part berlebih,
`File.size` di atas limit, dan total aktual di atas limit.

- [ ] **Step 2: Buat seluruh route dengan runtime dan max duration eksplisit**

Route import/release memakai:

```ts
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;
```

Route baca memakai runtime Node dan cache header sesuai mutabilitas data.

- [ ] **Step 3: Bekukan status dan header**

Contract test harus mencakup 200/201, 400, 401, 403, 404, 409, 410, 413;
default polygon preview `SUB_SLS`; header download `Content-Disposition` dari
nama yang dibangun server; MIME XLSX; serta endpoint V1 lama tetap 404/410.

- [ ] **Step 4: Buktikan semua route tidak lagi mencapai Nest**

Jalankan aplikasi Next tanpa container GIS dan lakukan request untuk seluruh
manifest Wilkerstat menggunakan session test. Semua endpoint harus memberi
response domain yang benar, bukan network error `localhost:4000`.

- [ ] **Step 5: Jalankan quality gate**

Run:

```bash
rtk pnpm test tests/contracts/gis/wilkerstat.contract.test.ts
rtk pnpm test:integration -- tests/e2e/wilkerstat.next-route.e2e.test.ts
rtk pnpm lint
rtk pnpm type-check
rtk pnpm build
```

Expected: semua route muncul di manifest build, 20/50 MiB limit teruji, dan
catch-all proxy hanya menerima thematic yang belum dipindah.

- [ ] **Step 6: Commit setelah otorisasi**

```bash
rtk git add src/app/api/gis/versions src/app/api/gis/wilkerstat src/shared/validations/gis src/interface-adapters/http/multipart tests/contracts/gis tests/e2e eslint.legacy-allowlist.mjs
rtk git commit -m "feat: migrate wilkerstat http api to next"
```

---

### Task 9: Persistensikan dry-run dan pindahkan tematik

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/20260906000000_thematic_import_draft/migration.sql`
- Create: `src/core/entities/thematic.ts`
- Create: `src/core/repositories/thematic-repository.ts`
- Create: `src/core/services/thematic/column-inference.ts`
- Create: `src/core/services/thematic/choropleth.ts`
- Create: `src/core/use-cases/thematic/*.ts`
- Create: `src/infrastructure/database/repositories/prisma-thematic-repository.ts`
- Create: `src/infrastructure/import/thematic/xlsx-thematic-parser.ts`
- Create: `src/application/composition/thematic.ts`
- Create routes under: `src/app/api/gis/thematic/`
- Create: `scripts/cleanup-thematic-import-drafts.ts`
- Test: `tests/contracts/gis/thematic.contract.test.ts`
- Test: `tests/integration/thematic.repository.integration.test.ts`

**Interfaces:**
- Produces: seluruh sepuluh endpoint tematik dan state dry-run yang tahan restart.

- [ ] **Step 1: Tulis migrasi aditif draft import**

Model final:

```prisma
model ThematicImportDraft {
  id          String   @id @default(uuid())
  versionId   String
  createdById String
  rows        Json
  columns     Json
  createdAt   DateTime @default(now())
  expiresAt   DateTime

  version WilkerstatVersion @relation("WilkerstatVersionImportDrafts", fields: [versionId], references: [id], onDelete: Cascade)
  creator User @relation("UserThematicImportDrafts", fields: [createdById], references: [id], onDelete: Restrict)

  @@index([expiresAt])
  @@index([createdById, expiresAt])
}
```

Tambahkan `thematicImportDrafts ThematicImportDraft[]
@relation("UserThematicImportDrafts")` ke `User` dan
`thematicImportDrafts ThematicImportDraft[]
@relation("WilkerstatVersionImportDrafts")` ke `WilkerstatVersion`. SQL hanya
`CREATE TABLE`, FK, dan index; tidak mengubah tabel historis.

- [ ] **Step 2: Pindahkan fungsi murni dengan characterization test**

Pindahkan `findSeparateCodeColumns`, `buildConcatCode`, inference tipe/join,
dedupe last-row-wins, quantile break, dan master column definitions ke core.
Test lama harus tetap lulus tanpa Nest/Prisma/XLSX import di core.

- [ ] **Step 3: Implementasikan draft repository dengan ownership dan TTL**

```ts
export interface ThematicDraftRepository {
  create(input: NewThematicDraft): Promise<ThematicDraft>;
  findOwned(id: string, actorId: string, now: Date): Promise<ThematicDraft | null>;
  consume<T>(id: string, actorId: string, work: (draft: ThematicDraft) => Promise<T>): Promise<T>;
  deleteExpired(before: Date): Promise<number>;
}
```

Commit harus membaca draft milik actor yang sama dan belum kedaluwarsa;
berhasil commit menghapus draft dalam transaksi yang sama. Actor lain mendapat
404 agar keberadaan draft tidak bocor.

- [ ] **Step 4: Buat Route Handler tematik**

Mutasi memakai `requireGisAdmin`; baca internal memakai `requireGisRead`.
Validasi body mapping dengan Zod strict. Import memakai `readUpload` dan MIME
Excel/CSV allowlist. Template/download menetapkan content type dan nama file
yang dibangun server.

- [ ] **Step 5: Uji restart dan cleanup**

Contract/integration test wajib membuktikan dry-run dapat di-commit setelah
composition instance baru dibuat, actor lain tidak dapat commit, expired
draft ditolak, append mempertahankan kolom lama, new insert atomik, duplicate
code dilaporkan, dan cleanup hanya menghapus row expired.

- [ ] **Step 6: Jalankan migrasi pada DB disposable dan quality gate**

Run:

```bash
rtk pnpm exec prisma generate
rtk pnpm test src/core/services/thematic
rtk pnpm test:integration -- tests/integration/thematic.repository.integration.test.ts tests/contracts/gis/thematic.contract.test.ts
rtk pnpm lint
rtk pnpm type-check
rtk pnpm build
```

Expected: semua endpoint tematik berfungsi tanpa Nest; migration dapat
diterapkan pada schema lama dan ulangannya terdeteksi aman oleh Prisma.

- [ ] **Step 7: Commit setelah otorisasi**

```bash
rtk git add prisma src/core src/infrastructure src/application src/app/api/gis/thematic scripts/cleanup-thematic-import-drafts.ts tests eslint.legacy-allowlist.mjs
rtk git commit -m "feat: migrate thematic workflows to next"
```

---

### Task 10: Tambahkan API GIS eksternal berversi

**Files:**
- Create routes under: `src/app/api/external/v1/gis/`
- Create: `src/interface-adapters/http/cors.ts`
- Create: `src/shared/config/gis-cors.ts`
- Modify: `.env.example`
- Test: `tests/contracts/gis/external-v1.contract.test.ts`
- Create: `docs/api/GIS_EXTERNAL_V1.md`

**Interfaces:**
- Consumes: use case Area/Wilkerstat/tematik yang sama dengan internal route.
- Produces: endpoint read-only eksternal dengan `X-API-Key`; tidak ada mutasi admin.

- [ ] **Step 1: Ekspos hanya endpoint read-only yang ada pada manifest**

Allowlist eksternal:

```ts
export const EXTERNAL_GIS_V1 = [
  "GET /versions",
  "GET /areas",
  "GET /areas/list",
  "GET /areas/geojson",
  "GET /thematic/template",
  "GET /thematic/datasets",
  "GET /thematic/datasets/:id/rows",
  "GET /thematic/datasets/:id/choropleth",
  "GET /thematic/master/columns",
  "GET /thematic/master/choropleth",
] as const;
```

Wilkerstat admin detail, batch file, preview draft, import, release, rollback,
PATCH, dan DELETE tidak masuk boundary eksternal.

- [ ] **Step 2: Terapkan API key dan CORS fail-closed**

`GIS_CORS_ORIGINS` adalah daftar origin eksplisit. Production tanpa nilai tidak
mengirim header CORS. Preflight hanya mengizinkan GET/HEAD/OPTIONS dan header
`Content-Type, X-API-Key`. Request tetap diautentikasi meski origin lolos.

- [ ] **Step 3: Tulis contract test seluruh boundary**

Assert: session cookie tanpa API key tetap 401; API key aktif 200; key nonaktif
401; mutation path 404/405; origin tidak dikenal tanpa
`Access-Control-Allow-Origin`; payload dan cache header sama dengan internal.

- [ ] **Step 4: Dokumentasikan cutover konsumen**

Dokumen harus memuat base URL `/api/external/v1/gis`, header, endpoint,
parameter, contoh curl tanpa key nyata, status error, cache, batas rate, dan
tanggal penghentian base URL Nest lama.

- [ ] **Step 5: Verifikasi**

Run: `rtk pnpm test tests/contracts/gis/external-v1.contract.test.ts && rtk pnpm lint && rtk pnpm type-check && rtk pnpm build`

Expected: contract suite lulus dan tidak ada secret pada client bundle.

- [ ] **Step 6: Commit setelah otorisasi**

```bash
rtk git add src/app/api/external src/interface-adapters/http/cors.ts src/shared/config/gis-cors.ts .env.example tests/contracts/gis/external-v1.contract.test.ts docs/api/GIS_EXTERNAL_V1.md docs/README.md
rtk git commit -m "feat: add versioned external gis api"
```

---

### Task 11: Cutover penuh dan pensiunkan NestJS

**Files:**
- Delete: `src/app/api/gis/[...path]/route.ts`
- Delete: `services/gis/`
- Modify: `src/lib/gis-client.ts`
- Modify: `package.json`
- Modify: `pnpm-workspace.yaml`
- Modify: `pnpm-lock.yaml`
- Modify: `docker-compose.yml`
- Delete: `services/gis/Dockerfile`
- Modify: `Dockerfile`
- Modify: `.github/workflows/deploy.yml`
- Modify: `.env.example`
- Modify: `AGENTS.md`
- Test: `tests/project-structure.test.ts`

**Interfaces:**
- Consumes: semua route Next Tasks 5–10 dan bukti observasi/benchmark.
- Produces: satu proses aplikasi; `GIS_URL`, `GIS_API_KEY`, JWT decrypt lintas proses, dan proxy hilang.

- [ ] **Step 1: Jalankan gerbang retirement sebelum delete**

Wajib tersedia:

- seluruh manifest endpoint `NEXT_PRIMARY`;
- integration/contract suite hijau;
- semua konsumen eksternal memakai V1 Next;
- log tujuh hari menunjukkan nol request ke service GIS;
- benchmark Task 16 memenuhi batas;
- restore backup telah diuji.

Jika satu bukti tidak ada, task berhenti tanpa deletion.

- [ ] **Step 2: Hapus proxy dan seluruh service Nest**

Hapus dependency `@nestjs/*`, `class-validator`, `class-transformer`,
`reflect-metadata`, `rxjs`, Express-specific types, `supertest`, dan workspace
`sigura-gis`. `pnpm-workspace.yaml` kemudian tidak diperlukan dan boleh dihapus
bila tidak ada workspace lain.

- [ ] **Step 3: Sederhanakan deploy**

Hapus service `gis`, `GIS_URL`, `GIS_API_KEY`, `NEXTAUTH_SECRET` khusus GIS,
image GIS, dependency Compose `app → gis`, dan health/log checks GIS. Pertahankan
db, pgbouncer, redis, app, readiness Wilkerstat, upload volume, dan migrasi.

- [ ] **Step 4: Tambahkan regression structure test**

```ts
test("NestJS dan proxy GIS tidak kembali", () => {
  expect(existsSync("services/gis")).toBe(false);
  expect(existsSync("src/app/api/gis/[...path]/route.ts")).toBe(false);
  const pkg = readFileSync("package.json", "utf8");
  expect(pkg).not.toMatch(/@nestjs|class-validator|GIS_URL|GIS_API_KEY/);
});
```

- [ ] **Step 5: Verifikasi penuh dari install bersih**

Run:

```bash
rtk pnpm install --frozen-lockfile
rtk pnpm lint
rtk pnpm type-check
rtk pnpm test
rtk pnpm test:integration
rtk pnpm build
rtk git diff --check
```

Expected: seluruh command exit 0 dan build hanya menghasilkan aplikasi Next.

- [ ] **Step 6: Commit setelah otorisasi**

```bash
rtk git add -u services/gis 'src/app/api/gis/[...path]/route.ts'
rtk git add package.json pnpm-lock.yaml pnpm-workspace.yaml docker-compose.yml Dockerfile .github/workflows/deploy.yml .env.example AGENTS.md tests/project-structure.test.ts src/lib/gis-client.ts
rtk git commit -m "refactor: retire nest gis service"
```

---

### Task 12: Upgrade Prisma 5.22 ke 7.8 pada backend tunggal

**Files:**
- Modify: `package.json`
- Modify: `pnpm-lock.yaml`
- Modify: `prisma/schema.prisma`
- Create: `prisma.config.ts`
- Modify: `src/infrastructure/database/prisma/client.ts`
- Modify: scripts Prisma yang terdampak
- Test: all repository integration tests

**Interfaces:**
- Consumes: satu Prisma client setelah Task 11.
- Produces: Prisma 7.8 tanpa perubahan schema/domain yang tidak terkait.

- [ ] **Step 1: Baca migration guide Prisma 7.8 dari dependency resmi saat eksekusi**

Catat perubahan generator, config, engine/adapter, environment loading, dan CLI
yang benar untuk versi 7.8 sebelum mengedit. Jangan memakai contoh major lain.

- [ ] **Step 2: Upgrade hanya Prisma packages**

Set:

```json
"@prisma/client": "7.8.0",
"prisma": "7.8.0",
"@prisma/adapter-pg": "7.8.0",
"pg": "^8.20.0"
```

Tambahkan `@types/pg: ^8.20.0` ke devDependencies. Jangan mengubah NextAuth
atau schema domain dalam task ini.

- [ ] **Step 3: Tambahkan konfigurasi Prisma dan driver adapter**

Create `prisma.config.ts`:

```ts
import { defineConfig } from "prisma/config";

try {
  process.loadEnvFile();
} catch {
  // Production dan CI menyuntikkan environment tanpa file .env.
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: {
    url: process.env["DATABASE_URL"],
    shadowDatabaseUrl: process.env["SHADOW_DATABASE_URL"],
  },
});
```

Target client:

```ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL wajib dikonfigurasi");
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

export const prisma = globalForPrisma.prisma ?? createClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
```

- [ ] **Step 4: Generate dan jalankan seluruh integration suite**

Run:

```bash
rtk pnpm exec prisma validate
rtk pnpm exec prisma generate
rtk pnpm test:integration
rtk pnpm type-check
rtk pnpm build
```

Expected: semua raw SQL, transaction option, PgBouncer runtime URL, direct
migration URL, enum mapping, dan JSON field tetap bekerja.

- [ ] **Step 5: Commit setelah otorisasi**

```bash
rtk git add package.json pnpm-lock.yaml prisma.config.ts prisma src/infrastructure/database scripts
rtk git commit -m "build: upgrade prisma to 7.8"
```

---

### Task 13: Upgrade NextAuth v4 ke Auth.js v5

**Files:**
- Replace: `src/lib/auth.ts` with target auth module under `src/infrastructure/auth/`
- Modify: `src/app/api/auth/[...nextauth]/route.ts`
- Modify: `src/proxy.ts`
- Modify: all `getServerSession(authOptions)` call sites
- Modify: `package.json`
- Modify: `pnpm-lock.yaml`
- Test: `tests/auth/*.test.ts`

**Interfaces:**
- Produces: exported `auth`, `handlers`, `signIn`, `signOut`; existing session shape `{ user: { id, role } }` tetap.

- [ ] **Step 1: Baca dokumentasi Auth.js v5 untuk versi yang dipin**

Gunakan konfigurasi Credentials provider yang didukung versi aktif. Pertahankan
JWT strategy, halaman `/login`, callback id/role, akun nonaktif, dan pesan aman.

- [ ] **Step 2: Buat test session contract sebelum migrasi**

Assert login valid, password salah, user tidak aktif, role tersimpan dalam JWT
dan session, `requireInternalUser` membaca shape sama, serta route admin tetap
401/403 sesuai kondisi.

- [ ] **Step 3: Migrasikan semua caller ke satu helper**

Target penggunaan server:

```ts
import { auth } from "@/infrastructure/auth/auth";

const session = await auth();
```

Tidak boleh tersisa `authOptions`, `getServerSession`, atau decrypt JWT internal
GIS.

- [ ] **Step 4: Verifikasi**

Run: `rtk pnpm test tests/auth src/infrastructure/auth && rtk pnpm lint && rtk pnpm type-check && rtk pnpm build`

Expected: contract auth lulus dan callback tidak membocorkan password/token.

- [ ] **Step 5: Commit setelah otorisasi**

```bash
rtk git add src/infrastructure/auth src/app/api/auth src/proxy.ts src/app src/modules package.json pnpm-lock.yaml tests/auth
rtk git commit -m "refactor: migrate authentication to authjs v5"
```

---

### Task 14: Pindahkan enam modul web ke struktur final

**Files:**
- Move: `src/modules/attachments/local-storage.ts` → `src/infrastructure/storage/local-photo-storage.ts`
- Split/move: `src/modules/forms/**` → `src/core/`, `src/application/`, `src/infrastructure/`, `src/presentation/`, `src/shared/validations/forms/`
- Split/move: `src/modules/projects/**` to matching layers
- Move: `src/modules/spatial/**` → `src/infrastructure/database/repositories/spatial/submissions/`
- Split/move: `src/modules/submissions/**` to matching layers
- Move: `src/modules/thematic/store.ts` → `src/presentation/hooks/thematic/use-thematic-map-store.ts`
- Modify: every import caller found by CodeGraph
- Delete: empty `src/modules/`

**Interfaces:**
- Produces: tidak ada perubahan API; seluruh import memakai layer final.

- [ ] **Step 1: Buat mapping file per modul sebelum `git mv`**

Aturan mapping:

| Jenis kode | Tujuan |
|---|---|
| Entity/type domain murni | `src/core/entities/<fitur>/` |
| Aturan murni | `src/core/services/<fitur>/` |
| Use case dengan port | `src/core/use-cases/<fitur>/` |
| Interface persistence/storage | `src/core/repositories/<fitur>/` |
| Prisma/PostGIS/storage/API | `src/infrastructure/**` |
| Zod boundary schema | `src/shared/validations/<fitur>/` |
| Composition | `src/application/composition/<fitur>.ts` |
| Server Action tipis | tetap dekat route atau `src/application/actions/<fitur>/` |
| Komponen reusable/hook/store | `src/presentation/**` |

- [ ] **Step 2: Refactor satu modul per commit candidate**

Urutan: attachments → spatial → forms → projects → submissions → thematic.
Untuk setiap modul: jalankan test sebelum move, `git mv`, rewrite semua import,
pastikan pencarian path lama nol, lalu test/typecheck. Jangan mengubah logika
pada commit pemindahan.

- [ ] **Step 3: Pecah `submit.ts` pada batas port**

Target signature:

```ts
export interface SubmissionDependencies {
  submissions: SubmissionRepository;
  attachments: AttachmentRepository;
  photos: PhotoStorage;
  areas: AreaDetectionRepository;
  clock: Clock;
}

export function createSubmitSubmission(deps: SubmissionDependencies) {
  return async function submitSubmission(input: SubmitEnvelope, actor: SubmissionActor): Promise<{ submissionId: string }>;
}
```

Pertahankan version pin, server-owned metadata, idempotency
`(submittedById, clientSubmissionId)`, area version, geometry, attachment, dan
status log dalam test.

- [ ] **Step 4: Jadikan action tipis**

Setiap action hanya: ambil session → validasi Zod → panggil composition →
revalidate path → kembalikan result aman. Pencarian berikut harus nol setelah
selesai:

Run: `rtk rg -n "@/lib/prisma|@/infrastructure/database" src/application/actions src/app --glob '*.tsx'`

Expected: nol import database dari action/page.

- [ ] **Step 5: Verifikasi setiap modul dan turunkan allowlist**

Run: `rtk pnpm test && rtk pnpm lint && rtk pnpm type-check && rtk git diff --check`

Expected: seluruh test lulus dan setiap `*_MAX` terkait turun; `src/modules`
akhirnya tidak ada.

- [ ] **Step 6: Commit setelah otorisasi per modul**

Contoh untuk satu modul:

```bash
rtk git add src tests eslint.legacy-allowlist.mjs
rtk git commit -m "refactor: move submissions into architecture layers"
```

Ulangi dengan nama modul aktual; jangan gabungkan keenam modul dalam satu commit.

---

### Task 15: Perbaiki data flow web dan pecah komponen tematik besar

**Files:**
- Modify: tujuh caller yang melakukan `fetch('/api/...')` ke aplikasi sendiri
- Modify: enam hook/caller React Query untuk data awal halaman
- Split: `src/components/thematic-map/ThematicMap.tsx`
- Split: `src/components/thematic-map/ThematicImportPanel.tsx`
- Move resulting components: `src/presentation/components/thematic/`
- Split: `src/lib/gis-client.ts` into contracts, transport, and client hooks
- Test: component/service tests adjacent to new files

**Interfaces:**
- Produces: Server Component membaca lewat composition; React Query hanya untuk interaksi klien; tidak ada file milik tim di atas 600 baris.

- [ ] **Step 1: Klasifikasikan setiap query sebelum konversi**

Data awal halaman → composition di Server Component. Autocomplete, polling,
optimistic mutation, infinite scroll, dan state peta interaktif → React Query.
Jangan mengonversi state interaktif ke Server Component hanya untuk mengurangi
jumlah hook.

- [ ] **Step 2: Konversi satu halaman per test cycle**

Target pattern:

```tsx
export default async function Page({ searchParams }: PageProps) {
  const query = parseSearchParams(await searchParams);
  const initial = await featureComposition().list(query);
  return <FeatureClient initial={initial} query={query} />;
}
```

Filter/sort/page yang dapat dibookmark memakai `searchParams`; UI interaktif
menerima initial data dan menginvalidasi query setelah mutasi.

- [ ] **Step 3: Pecah komponen peta berdasarkan tanggung jawab**

Target file:

- `thematic-map.tsx`: lifecycle MapLibre dan orchestration.
- `use-thematic-layers.ts`: source/layer/feature-state.
- `use-thematic-navigation.ts`: drill path dan breadcrumb.
- `thematic-legend.tsx`: legend/stats.
- `thematic-tooltip.ts`: DOM tooltip aman.
- `thematic-import-wizard.tsx`: state wizard.
- `thematic-import-mapping.tsx`: mapping kolom.

Setiap hook menerima data eksplisit; jangan membuat singleton map/store baru.

- [ ] **Step 4: Pecah `gis-client.ts`**

Target:

```text
src/shared/contracts/gis/**
src/infrastructure/api/gis/browser-transport.ts
src/presentation/hooks/gis/use-areas.ts
src/presentation/hooks/gis/use-wilkerstat.ts
src/presentation/hooks/gis/use-thematic.ts
```

Tidak boleh ada duplikasi `KABUPATEN`, dataset, polygon layer, atau response type.

- [ ] **Step 5: Verifikasi browser kritis**

Smoke: login → daftar kegiatan → builder/publish → lapangan online → offline
relaunch/sync → review → export → Wilkerstat master/polygon/release → peta
tematik/import. Catat langkah, akun role, tanggal, dan hasil; jangan menulis
klaim E2E otomatis karena repo belum memiliki Playwright yang dipelihara.

- [ ] **Step 6: Commit setelah otorisasi per halaman/komponen**

```bash
rtk git add src tests eslint.legacy-allowlist.mjs
rtk git commit -m "refactor: move initial page data to server components"
```

---

### Task 16: Hardening deployment, benchmark, dokumentasi, dan release gate

**Files:**
- Modify: `Dockerfile`
- Modify: `docker-compose.yml`
- Modify: `.github/workflows/ci.yml`
- Modify: `.github/workflows/deploy.yml`
- Modify: `scripts/docker-entrypoint.sh`
- Create: `scripts/benchmark-gis-import.ts`
- Create: `docs/deployment/FULL_NEXT_CUTOVER.md`
- Create: `docs/deployment/FULL_NEXT_ROLLBACK.md`
- Modify: `docs/CI_CD_SETUP.md`
- Modify: `docs/README.md`
- Modify: `AGENTS.md`

**Interfaces:**
- Consumes: backend tunggal dan struktur final.
- Produces: image/deploy tunggal dengan readiness fail-closed dan bukti kapasitas.

- [ ] **Step 1: Tambahkan health/readiness terpisah**

`/api/health` hanya membuktikan proses hidup. `/api/readiness` memeriksa DB,
Redis bila diwajibkan produksi, PostGIS extension, dan minimal satu
`WilkerstatVersion ACTIVE` yang memiliki `Area`. Response tidak memuat URL DB,
secret, atau query error.

- [ ] **Step 2: Jalankan benchmark data nyata**

Script mengukur durasi, RSS process, response ringan paralel, dan error count
saat import master, polygon, release, serta tematik. Kriteria lulus:

```text
web request errors = 0
peak RSS < 1.5 GiB
p95 light read < 2 seconds
each real import < 300 seconds
```

Jika gagal, Task 11 tidak boleh dipromosikan ke production; dokumentasikan
hasil dan buka keputusan worker/background job terpisah.

- [ ] **Step 3: Uji image dan Compose dari nol**

Run:

```bash
rtk docker compose build app
rtk docker compose up -d db pgbouncer redis app
rtk docker compose ps
rtk pnpm exec tsx scripts/benchmark-gis-import.ts
```

Expected: hanya satu container aplikasi, health/readiness sehat, tidak ada
network call ke port 4000, dan benchmark lulus.

- [ ] **Step 4: Uji backup/restore dan rollback aplikasi**

Pada environment disposable, buat backup, restore ke database baru, jalankan
readiness, deploy image aplikasi sebelumnya, lalu deploy image baru kembali.
Rollback tidak menghapus schema aditif `ThematicImportDraft`; versi lama harus
mengabaikannya.

- [ ] **Step 5: Jalankan gerbang final lengkap**

Run:

```bash
rtk pnpm install --frozen-lockfile
rtk pnpm lint
rtk pnpm type-check
rtk pnpm test
rtk pnpm test:coverage
rtk pnpm test:integration
rtk pnpm build
rtk git diff --check
```

Expected: seluruh command exit 0, coverage perubahan memenuhi 80%, lint
allowlist terkait berakhir nol, dan build/deploy tidak mereferensikan Nest/Bun.

- [ ] **Step 6: Selaraskan dokumentasi dengan runtime aktual**

Hapus diagram proxy/Nest dari `AGENTS.md`; dokumentasikan boundary internal dan
eksternal, toolchain pnpm/Node, perintah verifikasi, upload/import limit,
readiness, cleanup draft, backup, rollback, dan fakta bahwa Next self-hosted
dipakai sebagai backend tunggal.

- [ ] **Step 7: Commit setelah otorisasi**

```bash
rtk git add Dockerfile docker-compose.yml .github scripts docs AGENTS.md
rtk git commit -m "docs: finalize full next operations"
```

---

## Checklist akhir lintas-task

- [ ] Tidak ada `services/gis/`, `@nestjs/*`, `GIS_URL`, `GIS_API_KEY`, atau proxy internal.
- [ ] `/api/gis/**` hanya menerima session internal; mutasi hanya ADMIN.
- [ ] `/api/external/v1/gis/**` hanya menerima API key aktif dan hanya read-only.
- [ ] Semua endpoint lama tercatat pada manifest dan memiliki parity test.
- [ ] Import master/polygon/tematik menjaga batas file, transaksi, lock, dan error mapping.
- [ ] FormVersion, Submission, WilkerstatVersion, Area, outbox, dan idempotency invariants tetap lulus.
- [ ] Raw SQL/PostGIS hanya ada di repository spasial.
- [ ] `src/modules/` tidak tersisa dan dependency lint allowlist tidak naik.
- [ ] Tidak ada data awal halaman yang fetch ke Route Handler aplikasi sendiri.
- [ ] Prisma 7.8 dan Auth.js v5 diupgrade setelah backend tunggal stabil.
- [ ] CI verifikasi berjalan sebelum deploy; readiness deployment fail-closed.
- [ ] Benchmark, smoke browser, backup/restore, dan rollback memiliki bukti bertanggal.
