import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { createHash } from "node:crypto";
import type { Request } from "express";
import { PrismaService } from "../prisma/prisma.service";

/**
 * Guard API key untuk konsumen eksternal.
 * Header: X-API-Key. Dicocokkan via sha256(key) terhadap ApiClient.keyHash.
 */
@Injectable()
export class ApiKeyGuard implements CanActivate {
    constructor(private readonly prisma: PrismaService) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const req = context.switchToHttp().getRequest<Request>();
        const key = req.headers["x-api-key"];

        if (!key || typeof key !== "string") {
            throw new UnauthorizedException("Header X-API-Key wajib diisi");
        }

        const keyHash = createHash("sha256").update(key).digest("hex");
        const client = await this.prisma.apiClient.findUnique({ where: { keyHash } });

        if (!client || !client.isActive) {
            throw new UnauthorizedException("API key tidak valid atau nonaktif");
        }

        return true;
    }
}
