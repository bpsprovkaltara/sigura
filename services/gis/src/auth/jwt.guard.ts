import {
    CanActivate,
    ExecutionContext,
    ForbiddenException,
    Injectable,
    UnauthorizedException,
} from "@nestjs/common";
import { hkdfSync } from "node:crypto";
import { jwtDecrypt } from "jose";
import type { Request } from "express";

/**
 * Guard untuk operasi admin — verifikasi session token NextAuth v4.
 *
 * NextAuth v4 (strategy "jwt", tanpa encode/decode custom — persis setup
 * src/lib/auth.ts di app Next.js) menyimpan session sebagai JWE A256GCM
 * dengan key hasil HKDF-SHA256 dari NEXTAUTH_SECRET
 * (info: "NextAuth.js Generated Encryption Key", salt: "").
 *
 * Derivasi key TERVERIFIKASI (E2E Jul 2026): token hasil encode()
 * next-auth@4 asli berhasil didekripsi guard ini (401/403/201 sesuai role).
 * Bila upgrade major next-auth (v5 ganti format token), uji ulang; fallback:
 * pakai `decode()` dari "next-auth/jwt" langsung.
 *
 * Token diterima via:
 *   - Authorization: Bearer <session-token>   (dipakai server-to-server)
 *   - Cookie next-auth.session-token / __Secure-next-auth.session-token
 */
@Injectable()
export class JwtGuard implements CanActivate {
    async canActivate(context: ExecutionContext): Promise<boolean> {
        const req = context.switchToHttp().getRequest<Request>();
        const token = this.extractToken(req);

        if (!token) {
            throw new UnauthorizedException("Session token NextAuth tidak ditemukan");
        }

        const secret = process.env.NEXTAUTH_SECRET;
        if (!secret) {
            throw new UnauthorizedException("NEXTAUTH_SECRET tidak dikonfigurasi di GIS service");
        }

        try {
            const key = new Uint8Array(
                hkdfSync("sha256", secret, "", "NextAuth.js Generated Encryption Key", 32)
            );
            const { payload } = await jwtDecrypt(token, key, { clockTolerance: 15 });
            // payload berisi { id, role, ... } dari callback jwt di src/lib/auth.ts.
            // Guard ini hanya dipakai endpoint mutasi admin (import/activate/commit)
            // → enforce role ADMIN, bukan sekadar token valid.
            if ((payload as { role?: string }).role !== "ADMIN") {
                throw new ForbiddenException("Operasi ini butuh role ADMIN");
            }
            (req as Request & { user?: unknown }).user = payload;
            return true;
        } catch (e) {
            if (e instanceof ForbiddenException) throw e;
            throw new UnauthorizedException("Session token tidak valid");
        }
    }

    private extractToken(req: Request): string | undefined {
        const auth = req.headers.authorization;
        if (auth?.startsWith("Bearer ")) return auth.slice(7);

        // ponytail: parse cookie manual — hanya butuh dua nama cookie, tanpa lib cookie-parser
        const cookieHeader = req.headers.cookie;
        if (!cookieHeader) return undefined;
        for (const part of cookieHeader.split(";")) {
            const [name, ...rest] = part.trim().split("=");
            if (name === "next-auth.session-token" || name === "__Secure-next-auth.session-token") {
                return decodeURIComponent(rest.join("="));
            }
        }
        return undefined;
    }
}
