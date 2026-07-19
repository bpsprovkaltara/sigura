# Runbook Retirement SIGURA V1

Dokumen ini mengatur penghapusan final tabel `Business`, `SLSBoundary`, dan enum terkait. Operasi ini tidak boleh menjadi bagian dari deploy otomatis.

## Batas keselamatan

- Jadwalkan maintenance window dan hentikan semua writer.
- Dapatkan persetujuan operator yang berwenang.
- Buat backup database penuh, uji restore ke database terpisah, dan simpan checksum serta lokasi backup.
- Jalankan audit pada database target tanpa `--apply`. Jangan lanjut bila satu check gagal.
- Jangan gunakan backup kosong, backup yang belum diuji restore, atau backup dari database lain.
- Jangan menjalankan `prisma db push` dengan skema runtime setelah model V1 dihapus; gunakan migrasi aditif release, lalu script bergate ini untuk drop.
- Deployment membutuhkan secret `POSTGRES_PASSWORD`, `NEXTAUTH_SECRET`, dan `NEXTAUTH_URL`.

## Audit read-only

```bash
bun scripts/retire-v1.ts
```

Audit memverifikasi pemetaan satu-ke-satu Business ke Submission, seluruh nilai field/owner/tanggal/status/koordinat, geometri, attachment foto termasuk `photoBlob`, dan `StatusLog`. Audit juga membandingkan count, kode, nama, parent, geometri SLS, hierarchy, serta simplified geometry terhadap `Area` versi `2024.1`.

Script aman dijalankan ulang. Bila objek V1 sudah tidak ada, hasilnya no-op. Kegagalan audit adalah blocker yang harus diperbaiki melalui migrasi terpisah dan direview; script retirement tidak menebak atau memperbaiki data.

## Apply yang disetujui

Setelah audit bersih dan backup tervalidasi:

```bash
bun scripts/retire-v1.ts \
  --apply \
  --confirm=RETIRE_SIGURA_V1 \
  --backup-verified=RESTORE_TESTED \
  --backup-file=/absolute/path/to/verified-backup.sql
```

Parameter backup harus menunjuk hasil `pg_dump` non-kosong. Token `RESTORE_TESTED` adalah pernyataan operator bahwa restore test benar-benar berhasil; token bukan pengganti pengujian tersebut. Script mengulang seluruh audit sebelum membuka transaksi, lalu menjatuhkan objek V1 dalam satu transaksi. Jangan mengeksekusi perintah ini dari CI/CD.

## Post-check dan rollback

1. Jalankan kembali audit dan pastikan hasilnya idempotent no-op.
2. Pastikan tabel/type V1 tidak ada dan `WilkerstatVersion` ACTIVE memiliki `Area`.
3. Smoke-test login, kegiatan, lapangan, submission, review, ekspor, dan peta.
4. Pantau error aplikasi dan GIS service selama maintenance window.

Bila post-check gagal, hentikan writer, restore backup tervalidasi, deploy ulang release sebelum retirement, lalu ulangi smoke test. Jangan mencoba merekonstruksi tabel V1 secara manual dari data parsial.
