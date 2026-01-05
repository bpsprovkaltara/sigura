import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";

/**
 * GET /api/stats
 * Returns monitoring statistics for admin dashboard:
 * - byUser: geotagging count per user
 * - byRegion: geotagging count per kabupaten/kecamatan/desa
 */
export async function GET() {
    try {
        const session = await getServerSession(authOptions);

        if (!session) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        // Only ADMIN and SUPERVISOR can access stats
        if (session.user.role !== "ADMIN" && session.user.role !== "SUPERVISOR") {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        const { prisma } = await import("@/lib/prisma");

        // Get geotagging count per user
        const userStats = await prisma.business.groupBy({
            by: ["userId"],
            _count: { id: true },
            orderBy: { _count: { id: "desc" } },
        });

        // Get user details for the stats
        const userIds = userStats.map((s) => s.userId);
        const users = await prisma.user.findMany({
            where: { id: { in: userIds } },
            select: { id: true, name: true, email: true },
        });

        const userMap = new Map(users.map((u) => [u.id, u]));
        const byUser = userStats.map((s) => ({
            userId: s.userId,
            name: userMap.get(s.userId)?.name || "Unknown",
            email: userMap.get(s.userId)?.email || "",
            count: s._count.id,
        }));

        // Get SLS boundaries with counts
        const slsBoundaries = await prisma.sLSBoundary.findMany({
            select: {
                slsCode: true,
                kabupaten: true,
                kecamatan: true,
                desa: true,
            },
        });

        // Get business counts by slsCode
        const businessBySlsCode = await prisma.business.groupBy({
            by: ["slsCode"],
            _count: { id: true },
        });

        const slsCountMap = new Map(
            businessBySlsCode.map((b) => [b.slsCode, b._count.id])
        );

        // Aggregate by region hierarchy
        const kabupatenMap = new Map<string, number>();
        const kecamatanMap = new Map<string, { kecamatan: string; kabupaten: string; count: number }>();
        const desaMap = new Map<string, { desa: string; kecamatan: string; kabupaten: string; count: number }>();

        slsBoundaries.forEach((sls) => {
            const count = slsCountMap.get(sls.slsCode) || 0;

            // Aggregate kabupaten
            const kabCurrent = kabupatenMap.get(sls.kabupaten) || 0;
            kabupatenMap.set(sls.kabupaten, kabCurrent + count);

            // Aggregate kecamatan
            const kecKey = `${sls.kabupaten}|${sls.kecamatan}`;
            if (!kecamatanMap.has(kecKey)) {
                kecamatanMap.set(kecKey, { kecamatan: sls.kecamatan, kabupaten: sls.kabupaten, count: 0 });
            }
            kecamatanMap.get(kecKey)!.count += count;

            // Aggregate desa
            const desaKey = `${sls.kabupaten}|${sls.kecamatan}|${sls.desa}`;
            if (!desaMap.has(desaKey)) {
                desaMap.set(desaKey, { desa: sls.desa, kecamatan: sls.kecamatan, kabupaten: sls.kabupaten, count: 0 });
            }
            desaMap.get(desaKey)!.count += count;
        });

        const byRegion = {
            kabupaten: Array.from(kabupatenMap.entries())
                .map(([name, count]) => ({ name, count }))
                .sort((a, b) => b.count - a.count),
            kecamatan: Array.from(kecamatanMap.values())
                .sort((a, b) => b.count - a.count),
            desa: Array.from(desaMap.values())
                .sort((a, b) => b.count - a.count),
        };

        // Get total counts
        const totalBusinesses = await prisma.business.count();
        const totalUsers = await prisma.user.count();

        return NextResponse.json({
            byUser,
            byRegion,
            totals: {
                businesses: totalBusinesses,
                users: totalUsers,
            },
        });
    } catch (error) {
        console.error("Error fetching stats:", error);
        return NextResponse.json(
            { error: "Terjadi kesalahan server" },
            { status: 500 }
        );
    }
}
