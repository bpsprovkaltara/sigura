import { NextRequest, NextResponse } from "next/server";
import path from "path";
import { readPhoto } from "@/modules/attachments/photo-storage";

/**
 * GET /api/photos/[...path]
 *
 * Serve foto submission dari Garage, atau dari public/uploads/photos bila Garage tidak dikonfigurasi.
 *
 * Path examples:
 * - /api/photos/abc123.jpg -> foto abc123.jpg
 * - /api/photos/photos/abc123.jpg -> foto abc123.jpg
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

        const photo = await readPhoto(sanitizedPath);
        if (!photo) {
            return NextResponse.json(
                { error: "File not found" },
                { status: 404 }
            );
        }

        // Determine content type from extension
        const ext = path.extname(sanitizedPath).toLowerCase();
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
        return new NextResponse(photo, {
            status: 200,
            headers: {
                'Content-Type': contentType,
                'Content-Length': photo.length.toString(),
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
