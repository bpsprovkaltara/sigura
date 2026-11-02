# SIGURA GIS

Service NestJS wilayah dan tematik dalam workspace SIGURA. Port default 4000
tanpa global prefix; memakai schema PostgreSQL/PostGIS root. Browser masuk
melalui web/proxy, konsumen eksternal memakai API key, mutasi memakai JWT ADMIN.
PRODUCT/DESIGN diwarisi dari root; paket API ini tidak mempunyai sistem visual sendiri.

## Mulai cepat

Ikuti [setup root](../../README.md#mulai-cepat) agar dependency, client Prisma,
PostGIS dan environment sudah tersedia. Jalankan dari root:

```bash
bun run dev:gis
bun --filter sigura-gis type-check
```

NEXTAUTH_SECRET harus sama dengan web. DATABASE_URL menunjuk database yang
dipilih, PORT opsional. GIS tidak otomatis mendaftarkan ApiClient dari environment.

## Perintah

Manifest paket: dev/start memakai Bun (`bun --watch` / `bun`), dan image
juga. Jangan memakai `tsx`: decorator metadata tidak di-emit sehingga DI Nest
kosong. typecheck/type-check `tsc --noEmit`,
prisma:generate terhadap schema root.
test, test:coverage, test:integration:setup, test:integration dan test:e2e
meneruskan ke scripts root memakai `bun run --cwd ../..`. Integrasi/HTTP E2E
memerlukan PostGIS lokal disposable dengan TEST_DATABASE_URL dan
TEST_DATABASE_DISPOSABLE=1; tidak memakai DATABASE_URL aplikasi sebagai fallback.

## Rujukan

[API](../../docs/api.md), [database](../../docs/database.md),
[development](../../docs/development.md), [operations](../../docs/operations.md),
[AGENTS root](../../AGENTS.md) dan [DESIGN root](../../DESIGN.md).
Image menjalankan `bun run src/main.ts` dari `services/gis/` dengan
`tsconfig.json` root dan GIS. Bun memakai tsconfig terdekat per file, jadi alias
`@/*` di `src/` root dan decorator di GIS sama-sama ter-resolve. Entrypoint hanya menunggu database; migrasi aditif
tetap dijalankan container web.
