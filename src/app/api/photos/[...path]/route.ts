import { NextRequest, NextResponse } from "next/server";
import { readFile } from "fs/promises";
import { existsSync } from "fs";
import path from "path";

/**
 * GET /api/photos/[...path]
 *
 * Serve foto dari folder uploads.
 * Diperlukan untuk Docker standalone mode dimana static files
 * dari public/ tidak otomatis di-serve.
 *
 * Path examples:
 * - /api/photos/abc123.jpg -> serves public/uploads/photos/abc123.jpg
 * - /api/photos/photos/abc123.jpg -> serves public/uploads/photos/abc123.jpg
 */
export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ path: string[] }> }
) {
    try {
        const { path: pathSegments } = await params;

        if (!pathSegments || pathSegments.length === 0) {
            return NextResponse.json(
                { error: "Path is required" },
                { status: 400 }
            );
        }

        // Join path segments and normalize
        let filePath = pathSegments.join("/");

        // Remove 'photos/' prefix if present (for backward compatibility)
        if (filePath.startsWith("photos/")) {
            filePath = filePath.substring(7);
        }

        // Sanitize path to prevent directory traversal
        const sanitizedPath = path.normalize(filePath).replace(/^(\.\.(\/|\\|$))+/, '');

        // Construct full file path
        const uploadDir = path.join(process.cwd(), "public", "uploads", "photos");
        const fullPath = path.join(uploadDir, sanitizedPath);

        // Security check: ensure path is within uploads directory
        if (!fullPath.startsWith(uploadDir)) {
            return NextResponse.json(
                { error: "Invalid path" },
                { status: 403 }
            );
        }

        // Check if file exists
        if (!existsSync(fullPath)) {
            return NextResponse.json(
                { error: "File not found" },
                { status: 404 }
            );
        }

        // Read file
        const fileBuffer = await readFile(fullPath);

        // Determine content type from extension
        const ext = path.extname(fullPath).toLowerCase();
        const contentTypeMap: Record<string, string> = {
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.png': 'image/png',
            '.gif': 'image/gif',
            '.webp': 'image/webp',
            '.avif': 'image/avif',
        };
        const contentType = contentTypeMap[ext] || 'application/octet-stream';

        // Return file with appropriate headers
        return new NextResponse(fileBuffer, {
            status: 200,
            headers: {
                'Content-Type': contentType,
                'Content-Length': fileBuffer.length.toString(),
                'Cache-Control': 'public, max-age=31536000, immutable', // Cache for 1 year
                'X-Content-Type-Options': 'nosniff',
            },
        });
    } catch (error) {
        console.error("Error serving photo:", error);
        return NextResponse.json(
            { error: "Failed to serve photo" },
            { status: 500 }
        );
    }
}
