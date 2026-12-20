import { AppError } from "@/core/errors/app-error";

export async function readJsonBody(request: Request): Promise<unknown> {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.includes("application/json")) {
    throw new AppError("VALIDATION", "Content-Type harus application/json");
  }
  try {
    return await request.json();
  } catch {
    throw new AppError("VALIDATION", "Body JSON tidak valid");
  }
}
