import { NextRequest, NextResponse } from "next/server";
import { MOCK_SLS_BOUNDARIES } from "@/lib/mock-data";

const isDemoMode = process.env.DEMO_MODE === "true";

/**
 * GET /api/sls-boundaries/viewport
 * 
 * Fetch SLS boundaries within a bounding box for viewport-based loading.
 * This significantly reduces data transfer from ~12MB to only visible boundaries.
 * 
 * Query params:
 * - minLng: minimum longitude (west)
 * - minLat: minimum latitude (south)
 * - maxLng: maximum longitude (east)
 * - maxLat: maximum latitude (north)
 * 
 * If no params provided, returns all boundaries (fallback for initial load).
 */
export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const minLng = parseFloat(searchParams.get("minLng") || "");
        const minLat = parseFloat(searchParams.get("minLat") || "");
        const maxLng = parseFloat(searchParams.get("maxLng") || "");
        const maxLat = parseFloat(searchParams.get("maxLat") || "");

        const hasViewport = !isNaN(minLng) && !isNaN(minLat) && !isNaN(maxLng) && !isNaN(maxLat);

        // Demo mode - return mock boundaries (filtered if viewport provided)
        if (isDemoMode) {
            if (hasViewport && MOCK_SLS_BOUNDARIES.features) {
                const filtered = {
                    ...MOCK_SLS_BOUNDARIES,
                    features: MOCK_SLS_BOUNDARIES.features.filter((feature: any) => {
                        // Check if any coordinate in the polygon is within viewport
                        const coords = feature.geometry?.coordinates;
                        if (!coords) return false;
                        return isGeometryInViewport(coords, minLng, minLat, maxLng, maxLat);
                    })
                };
                return NextResponse.json(filtered);
            }
            return NextResponse.json(MOCK_SLS_BOUNDARIES);
        }

        // Production mode - use database with viewport filtering
        const { prisma } = await import("@/lib/prisma");

        // Fetch all boundaries and filter in JS based on viewport
        // This approach works immediately without database changes
        // TODO: Add database-level spatial indexing for better performance with 50K+ records
        const allBoundaries = await prisma.sLSBoundary.findMany({
            select: {
                slsCode: true,
                slsName: true,
                desa: true,
                kecamatan: true,
                kabupaten: true,
                provinsi: true,
                geojson: true,
            },
        });

        let boundaries;

        if (hasViewport) {
            // Filter boundaries by viewport using geometry intersection
            boundaries = allBoundaries.filter((b) => {
                const geojson = b.geojson as any;
                if (!geojson?.coordinates) return false;
                return isGeometryInViewport(geojson.coordinates, minLng, minLat, maxLng, maxLat);
            });
        } else {
            // No viewport - return all
            boundaries = allBoundaries;
        }

        // Convert to GeoJSON FeatureCollection
        const featureCollection = {
            type: "FeatureCollection",
            features: boundaries.map((boundary) => ({
                type: "Feature",
                properties: {
                    slsCode: boundary.slsCode,
                    slsName: boundary.slsName,
                    desa: boundary.desa,
                    kecamatan: boundary.kecamatan,
                    kabupaten: boundary.kabupaten,
                    provinsi: boundary.provinsi,
                },
                geometry: boundary.geojson,
            })),
        };

        // Add cache headers for better performance
        const response = NextResponse.json(featureCollection);
        response.headers.set("Cache-Control", "public, max-age=300, stale-while-revalidate=600");

        return response;
    } catch (error) {
        console.error("Error fetching SLS boundaries in viewport:", error);
        return NextResponse.json(
            { error: "Terjadi kesalahan server" },
            { status: 500 }
        );
    }
}

/**
 * Check if any part of a geometry intersects with the viewport
 */
function isGeometryInViewport(
    coordinates: any,
    minLng: number,
    minLat: number,
    maxLng: number,
    maxLat: number
): boolean {
    // Handle different geometry types (Polygon, MultiPolygon)
    if (Array.isArray(coordinates)) {
        // Check if it's a coordinate pair [lng, lat]
        if (coordinates.length === 2 && typeof coordinates[0] === "number") {
            const [lng, lat] = coordinates;
            return lng >= minLng && lng <= maxLng && lat >= minLat && lat <= maxLat;
        }

        // Recursively check nested arrays
        return coordinates.some((coord) =>
            isGeometryInViewport(coord, minLng, minLat, maxLng, maxLat)
        );
    }
    return false;
}
