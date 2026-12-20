import { AppError } from "@/core/errors/app-error";
import { MAX_IMPORT_FILE_BYTES } from "./wilkerstat-limits";

export interface MasterUpload {
  buffer: Buffer;
  originalname: string;
  mimetype?: string;
}

/**
 * shortcut: unggahan dibaca utuh ke memori (tanpa parser streaming),
 * upgrade bila RSS proses saat impor 20MB terbukti bermasalah.
 */
export function assertMasterImportHeaders(request: Request): void {
  const declaredLength = request.headers.get("content-length");
  if (declaredLength !== null && Number(declaredLength) > MAX_IMPORT_FILE_BYTES) {
    throw new AppError("PAYLOAD_TOO_LARGE", "Unggahan melebihi 20MB");
  }
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.startsWith("multipart/form-data")) {
    throw new AppError("VALIDATION", "Content-Type harus multipart/form-data");
  }
}

export async function readMasterImportUpload(request: Request): Promise<MasterUpload> {
  assertMasterImportHeaders(request);
  const form = await request.formData().catch(() => null);
  if (!form) {
    throw new AppError("VALIDATION", "Content-Type harus multipart/form-data");
  }
  const files = form.getAll("file");
  const extraKeys = Array.from(form.keys()).filter((key) => key !== "file");
  if (extraKeys.length > 0 || files.length > 1) {
    throw new AppError("VALIDATION", "Unggahan master hanya menerima satu file");
  }
  const file = files[0];
  if (!(file instanceof File) || file.size === 0) {
    throw new AppError("VALIDATION", "File master wajib diunggah");
  }
  if (file.size > MAX_IMPORT_FILE_BYTES) {
    throw new AppError("PAYLOAD_TOO_LARGE", "Unggahan melebihi 20MB");
  }
  return {
    buffer: Buffer.from(await file.arrayBuffer()),
    originalname: file.name,
    mimetype: file.type || undefined,
  };
}
