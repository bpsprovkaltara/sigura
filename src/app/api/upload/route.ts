import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { writeFile, mkdir } from "fs/promises";
import { existsSync } from "fs";
import path from "path";

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads", "photos");

export async function POST(req: NextRequest) {
    try {
        const session = await getServerSession(authOptions);

        if (!session) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const body = await req.json();
        const { imageData, businessId } = body;

        if (!imageData) {
            return NextResponse.json(
                { error: "No image data provided" },
                { status: 400 }
            );
        }

        // Validate base64 image
        if (!imageData.startsWith("data:image/")) {
            return NextResponse.json(
                { error: "Invalid image format" },
                { status: 400 }
            );
        }

        // Ensure upload directory exists
        if (!existsSync(UPLOAD_DIR)) {
            await mkdir(UPLOAD_DIR, { recursive: true });
        }

        // Extract base64 data (remove data:image/jpeg;base64, prefix)
        const base64Data = imageData.replace(/^data:image\/\w+;base64,/, "");
        const buffer = Buffer.from(base64Data, "base64");

        // Generate unique filename
        const timestamp = Date.now();
        const uniqueId = businessId || `temp-${Math.random().toString(36).substring(7)}`;
        const filename = `${uniqueId}-${timestamp}.jpg`;
        const filepath = path.join(UPLOAD_DIR, filename);

        // Write file to disk
        await writeFile(filepath, buffer);

        // Get base URL from environment or request headers
        const baseUrl = process.env.NEXTAUTH_URL ||
                       `${req.headers.get('x-forwarded-proto') || 'https'}://${req.headers.get('host')}`;

        // Return the absolute public URL
        const photoUrl = `${baseUrl}/uploads/photos/${filename}`;

        console.log(`✅ Photo uploaded: ${photoUrl} (${Math.round(buffer.length / 1024)}KB)`);

        return NextResponse.json({
            success: true,
            photoUrl,
            fileSize: buffer.length,
        });
    } catch (error) {
        console.error("Error uploading photo:", error);
        return NextResponse.json(
            { error: "Failed to upload photo" },
            { status: 500 }
        );
    }
}
