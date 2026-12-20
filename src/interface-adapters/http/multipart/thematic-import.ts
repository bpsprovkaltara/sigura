import { AppError } from "@/core/errors/app-error";
import { MAX_IMPORT_FILE_BYTES } from "./wilkerstat-limits";

export const MAX_THEMATIC_IMPORT_BYTES = MAX_IMPORT_FILE_BYTES;

/**
 * shortcut: unggahan dibaca utuh ke memori (tanpa parser streaming),
 * upgrade bila RSS proses saat impor 20MB terbukti bermasalah.
 */
export function assertThematicImportHeaders(request: Request): void {
  const declaredLength = request.headers.get("content-length");
  if (declaredLength !== null && Number(declaredLength) > MAX_THEMATIC_IMPORT_BYTES) {
    throw new AppError("PAYLOAD_TOO_LARGE", "Unggahan melebihi 20MB");
  }
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.startsWith("multipart/form-data")) {
    throw new AppError("VALIDATION", "Content-Type harus multipart/form-data");
  }
}

export async function readThematicImportUpload(request: Request): Promise<{ buffer: Buffer; version: string }> {
  assertThematicImportHeaders(request);
  const form = await request.formData().catch(() => null);
  if (!form) {
    throw new AppError("VALIDATION", "Content-Type harus multipart/form-data");
  }
  const file = form.get("file");
  if (!(file instanceof File)) {
    throw new AppError("VALIDATION", 'File "file" (Excel/CSV) wajib diunggah');
  }
  if (file.size > MAX_THEMATIC_IMPORT_BYTES) {
    throw new AppError("PAYLOAD_TOO_LARGE", "Unggahan melebihi 20MB");
  }
  const version = form.get("version");
  return {
    buffer: Buffer.from(await file.arrayBuffer()),
    version: typeof version === "string" ? version : "",
  };
}
