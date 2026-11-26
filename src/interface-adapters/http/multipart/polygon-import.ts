import { AppError } from "@/core/errors/app-error";
import { POLYGON_LAYERS } from "@/core/services/wilkerstat/datasets";
import type { PolygonUpload } from "@/infrastructure/import/wilkerstat/polygon-upload";
import { MAX_IMPORT_FILE_BYTES } from "./wilkerstat-limits";

function tooLarge() {
  return new AppError("PAYLOAD_TOO_LARGE", "Unggahan melebihi 20MB");
}

export async function readPolygonImportUpload(request: Request): Promise<PolygonUpload> {
  if (Number(request.headers.get("content-length")) > MAX_IMPORT_FILE_BYTES) {
    throw tooLarge();
  }

  const contentType = request.headers.get("content-type");
  if (!request.body || !contentType || !/^multipart\/form-data\s*;/i.test(contentType)) {
    throw new AppError("VALIDATION", "Content-Type harus multipart/form-data");
  }

  // Batasi juga request chunked sebelum parser multipart menampung seluruh paket.
  let bytesRead = 0;
  const boundedBody = request.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      bytesRead += chunk.byteLength;
      if (bytesRead > MAX_IMPORT_FILE_BYTES) throw tooLarge();
      controller.enqueue(chunk);
    },
  }));
  const form = await new Response(boundedBody, {
    headers: { "content-type": contentType },
  }).formData().catch(() => {
    if (bytesRead > MAX_IMPORT_FILE_BYTES) throw tooLarge();
    throw new AppError("VALIDATION", "Paket multipart polygon tidak valid");
  });

  const files = new Map<string, File>();
  for (const [field, file] of form) {
    if (files.has(field) || !POLYGON_LAYERS.some((spec) => spec.field === field) || !(file instanceof File)) {
      throw new AppError("VALIDATION", "Unggahan polygon hanya menerima satu file per layer");
    }
    if (
      !file.name.trim() || file.name === "." || file.name === ".." ||
      /[/\\]/.test(file.name) || Buffer.byteLength(file.name) > 255 ||
      Array.from(file.name).some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)
    ) {
      throw new AppError("VALIDATION", "Nama file polygon tidak valid");
    }
    files.set(field, file);
  }

  const upload: PolygonUpload = {};
  for (const [field, file] of files) {
    upload[field] = {
      buffer: Buffer.from(await file.arrayBuffer()),
      originalname: file.name,
      mimetype: file.type || undefined,
    };
  }
  return upload;
}
