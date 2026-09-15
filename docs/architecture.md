# Pagar Arsitektur SIGURA

Pagar ini mengunci arah refactor full Next.js tanpa memindahkan perilaku
aplikasi pada tahap ini.

```text
src/app/ ────────────────┐
src/presentation/ ───────┼──> src/application/composition/ ───> src/core/
                          │                                      ▲
src/infrastructure/ ─────┴──────────────────────────────────────┘
```

- `core/` memuat entity, port repository, use case, dan error domain. Ia tidak
  bergantung pada Next, React, Prisma, database, atau UI.
- `application/composition/` merakit port core dengan adapter infrastruktur.
- `infrastructure/` menyediakan adapter database, auth, dan layanan eksternal.
  Raw SQL/PostGIS hanya boleh ada di
  `src/infrastructure/database/repositories/spatial/`.
- Server Component membaca data melalui composition, bukan `fetch()` ke Route
  Handler aplikasi sendiri. Server Action dan Route Handler hanya melakukan
  auth, validasi input, pemetaan respons HTTP/revalidasi, lalu memanggil
  composition; keduanya tidak mengakses Prisma langsung.
- `presentation/` hanya merender UI. Data diterima sebagai prop atau hook
  endpoint; komponen tidak menjalankan use case atau mengimpor infrastruktur.

Route internal `/api/gis/**` tetap memakai session, sementara route eksternal
`/api/external/v1/gis/**` hanya memakai API key. Keduanya tidak menjadi
fallback satu sama lain. Route Handler melakukan auth, validasi input, dan
pemetaan HTTP; aturan bisnis tinggal di use case.

## Pengecualian legacy

`eslint.legacy-allowlist.mjs` mencatat pelanggaran yang sudah ada saat pagar
dinyalakan. Nilai `*_MAX` adalah baseline dan test arsitektur menolak daftar
yang bertambah. Saat sebuah file direfactor hingga mematuhi aturan, hapus
path-nya dan turunkan nilai `*_MAX` pada perubahan yang sama. Pengecualian
`ThematicMap.tsx` hanya untuk batas 600 baris; ia tidak membebaskan aturan
dependency.
