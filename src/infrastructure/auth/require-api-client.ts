import { createHash } from "node:crypto";
import { AppError } from "@/core/errors/app-error";
import { prisma } from "@/lib/prisma";

export interface ApiActor {
  id: string;
  name: string;
}

export async function requireApiClient(request: Request): Promise<ApiActor> {
  const key = request.headers.get("X-API-Key");
  if (!key || key.includes(",")) {
    throw new AppError("UNAUTHORIZED", "API key tidak valid");
  }

  const keyHash = createHash("sha256").update(key).digest("hex");
  const client = await prisma.apiClient.findUnique({
    where: { keyHash },
    select: { id: true, name: true, isActive: true },
  });

  if (!client?.isActive) {
    throw new AppError("UNAUTHORIZED", "API key tidak valid");
  }

  return { id: client.id, name: client.name };
}
