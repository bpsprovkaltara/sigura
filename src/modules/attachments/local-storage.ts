import { mkdir, rm, writeFile } from "fs/promises";
import { existsSync } from "fs";
import path from "path";
import { randomUUID } from "crypto";

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads", "photos");

/**
 * Simpan foto base64 data-url ke disk lokal, kembalikan URL `/api/photos/...`.
 * File disajikan kembali oleh `/api/photos/[...path]`.
 *
 * ponytail: satu implementasi lokal saja, bukan interface StorageAdapter —
 * upgrade ke S3/MinIO saat benar-benar dibutuhkan (per plans/ARSITEKTUR_SIGURA_V2.md).
 */
export async function saveDataUrlImage(dataUrl: string): Promise<string> {
  if (!dataUrl.startsWith("data:image/")) {
    throw new Error("Format foto tidak valid");
  }

  if (!existsSync(UPLOAD_DIR)) {
    await mkdir(UPLOAD_DIR, { recursive: true });
  }

  const base64Data = dataUrl.replace(/^data:image\/\w+;base64,/, "");
  const buffer = Buffer.from(base64Data, "base64");
  const filename = `${randomUUID()}.jpg`;
  await writeFile(path.join(UPLOAD_DIR, filename), buffer);

  return `/api/photos/${filename}`;
}

const PHOTO_URL = /^\/api\/photos\/([0-9a-f-]{36}\.jpg)$/;

/** Hapus foto yang ditulis `saveDataUrlImage`; URL lain diabaikan agar tidak pernah keluar dari UPLOAD_DIR. */
export async function deleteSavedImage(url: string): Promise<void> {
  const match = PHOTO_URL.exec(url);
  if (!match) return;
  await rm(path.join(UPLOAD_DIR, match[1]), { force: true });
}
