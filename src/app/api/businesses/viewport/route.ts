import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";

const isDemoMode = process.env.DEMO_MODE === "true";

/**
 * GET /api/businesses/viewport
 * 
 * Fetch businesses within a bounding box for map display.
 * Returns minimal data optimized for GeoJSON layer rendering.
 * 
 * Query params:
 * - minLng: minimum longitude
 * - minLat: minimum latitude
 * - maxLng: maximum longitude
 * - maxLat: maximum latitude
 */
export async function GET(req: NextRequest) {
    try {
        const session = await getServerSession(authOptions);

        if (!session) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { searchParams } = new URL(req.url);
        const minLng = parseFloat(searchParams.get("minLng") || "");
        const minLat = parseFloat(searchParams.get("minLat") || "");
        const maxLng = parseFloat(searchParams.get("maxLng") || "");
        const maxLat = parseFloat(searchParams.get("maxLat") || "");

        // Validate bounding box parameters
        if (isNaN(minLng) || isNaN(minLat) || isNaN(maxLng) || isNaN(maxLat)) {
            return NextResponse.json(
                { error: "Invalid bounding box parameters. Required: minLng, minLat, maxLng, maxLat" },
                { status: 400 }
            );
        }

        // Demo mode - return mock GeoJSON
        if (isDemoMode) {
            const { MOCK_BUSINESSES } = await import("@/lib/mock-data");

            // Filter by bounding box
            const filteredBusinesses = MOCK_BUSINESSES.filter(b =>
                b.longitude >= minLng &&
                b.longitude <= maxLng &&
                b.latitude >= minLat &&
                b.latitude <= maxLat
            );

            // Convert to GeoJSON FeatureCollection
            const geojson = {
                type: "FeatureCollection",
                features: filteredBusinesses.map((b: any) => ({
                    type: "Feature",
                    geometry: {
                        type: "Point",
                        coordinates: [b.longitude, b.latitude]
                    },
                    properties: {
                        id: b.id,
                        name: b.name,
                        category: b.category,
                        businessActivity: b.businessActivity,
                        status: b.status,
                        userId: b.userId,
                        photoUrl: b.photoUrl,
                        yearEstablished: b.yearEstablished,
                        isOwn: b.userId === session.user.id
                    }
                }))
            };

            return NextResponse.json(geojson);
        }

        // Production mode - use database
        const { prisma } = await import("@/lib/prisma");

        const businesses = await prisma.business.findMany({
            where: {
                latitude: {
                    gte: minLat,
                    lte: maxLat
                },
                longitude: {
                    gte: minLng,
                    lte: maxLng
                }
            },
            select: {
                id: true,
                name: true,
                category: true,
                businessActivity: true,
                status: true,
                latitude: true,
                longitude: true,
                userId: true,
                photoUrl: true,
                yearEstablished: true,
            }
        });

        // Convert to GeoJSON FeatureCollection
        const geojson = {
            type: "FeatureCollection",
            features: businesses.map(b => ({
                type: "Feature",
                geometry: {
                    type: "Point",
                    coordinates: [b.longitude, b.latitude]
                },
                properties: {
                    id: b.id,
                    name: b.name,
                    category: b.category,
                    businessActivity: b.businessActivity,
                    status: b.status,
                    userId: b.userId,
                    photoUrl: b.photoUrl,
                    yearEstablished: b.yearEstablished,
                    isOwn: b.userId === session.user.id
                }
            }))
        };

        return NextResponse.json(geojson);
    } catch (error) {
        console.error("Error fetching businesses in viewport:", error);
        return NextResponse.json(
            { error: "Terjadi kesalahan server" },
            { status: 500 }
        );
    }
}
