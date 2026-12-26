import { mkdir, readFile, rm, writeFile } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads", "photos");

/** Bucket Garage (S3) bila `S3_BUCKET` di-set; tanpa itu foto memakai folder lokal (dev, tes, Compose). */
function garage() {
  const { S3_BUCKET, S3_ENDPOINT, S3_REGION, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY } = process.env;
  if (!S3_BUCKET) return null;
  // Tanpa endpoint, Bun diam-diam mengirim foto ke AWS.
  if (!S3_ENDPOINT) throw new Error("S3_ENDPOINT wajib di-set bila S3_BUCKET dipakai");
  return new Bun.S3Client({
    bucket: S3_BUCKET,
    endpoint: S3_ENDPOINT,
    region: S3_REGION || "garage",
    accessKeyId: S3_ACCESS_KEY_ID,
    secretAccessKey: S3_SECRET_ACCESS_KEY,
  });
}

const keyOf = (filename: string) => `photos/${filename}`;

/**
 * Simpan foto base64 data-url, kembalikan URL `/api/photos/...`.
 * File disajikan kembali oleh `/api/photos/[...path]`.
 */
export async function saveDataUrlImage(dataUrl: string): Promise<string> {
  if (!dataUrl.startsWith("data:image/")) {
    throw new Error("Format foto tidak valid");
  }

  const base64Data = dataUrl.replace(/^data:image\/\w+;base64,/, "");
  const buffer = Buffer.from(base64Data, "base64");
  const filename = `${randomUUID()}.jpg`;

  const bucket = garage();
  if (bucket) {
    await bucket.write(keyOf(filename), buffer, { type: "image/jpeg" });
  } else {
    await mkdir(UPLOAD_DIR, { recursive: true });
    await writeFile(path.join(UPLOAD_DIR, filename), buffer);
  }

  return `/api/photos/${filename}`;
}

/** Isi foto, atau `null` bila tidak ada. Gangguan penyimpanan tetap dilempar, bukan dianggap "tidak ada". */
export async function readPhoto(filename: string): Promise<Uint8Array<ArrayBuffer> | null> {
  const file = path.join(UPLOAD_DIR, filename);
  if (!file.startsWith(UPLOAD_DIR + path.sep)) return null;

  const bucket = garage();
  try {
    return bucket ? await bucket.file(keyOf(filename)).bytes() : new Uint8Array(await readFile(file));
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === "NoSuchKey" || code === "ENOENT" || code === "EISDIR") return null;
    throw error;
  }
}

const PHOTO_URL = /^\/api\/photos\/([0-9a-f-]{36}\.jpg)$/;

/** Hapus foto yang ditulis `saveDataUrlImage`; URL lain diabaikan agar tidak pernah keluar dari folder foto. */
export async function deleteSavedImage(url: string): Promise<void> {
  const match = PHOTO_URL.exec(url);
  if (!match) return;
  const bucket = garage();
  if (bucket) await bucket.delete(keyOf(match[1]));
  else await rm(path.join(UPLOAD_DIR, match[1]), { force: true });
}
