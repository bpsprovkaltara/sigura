import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/**
 * GET /api/profile/stats
 * 
 * Mengambil statistik geotagging untuk user yang sedang login.
 * 
 * Query Parameters:
 * - team: "true" - (SUPERVISOR only) Menampilkan statistik seluruh tim
 * 
 * Response:
 * - totalBusinesses: Total usaha yang di-tag user
 * - syncedBusinesses: Jumlah yang sudah tersinkron
 * - activeBusinesses: Jumlah usaha ACTIVE
 * - closedBusinesses: Jumlah usaha INACTIVE/CLOSED
 * - categoryBreakdown: Breakdown per kategori KBLI
 * - dailyActivity: Aktivitas 7 hari terakhir
 * - slsCoverage: Cakupan wilayah SLS
 * - teamStats: (SUPERVISOR only) Statistik per anggota tim
 */
export async function GET(request: NextRequest) {
    try {
        const session = await getServerSession(authOptions);

        if (!session?.user?.id) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 }
            );
        }

        const { searchParams } = new URL(request.url);
        const showTeam = searchParams.get("team") === "true";
        const userRole = session.user.role;
        const userId = session.user.id;

        // Determine which users to include in stats
        let userFilter: { userId?: string; userId_in?: string[] } = { userId };

        // SUPERVISOR can see team stats
        if (userRole === "SUPERVISOR" && showTeam) {
            // Get all ENUMERATOR users (simplified - no direct supervisor-enumerator relationship)
            // In production, you might want a proper team structure
            const teamMembers = await prisma.user.findMany({
                where: { role: "ENUMERATOR" },
                select: { id: true }
            });
            const teamIds = teamMembers.map(m => m.id);
            teamIds.push(userId); // Include supervisor's own data
            userFilter = { userId_in: teamIds } as any;
        }

        // Build where clause
        const whereClause = showTeam && userRole === "SUPERVISOR"
            ? { userId: { in: (userFilter as any).userId_in } }
            : { userId };

        // 1. Basic counts
        const [totalBusinesses, activeBusinesses, closedBusinesses] = await Promise.all([
            prisma.business.count({ where: whereClause }),
            prisma.business.count({ where: { ...whereClause, status: "ACTIVE" } }),
            prisma.business.count({ where: { ...whereClause, status: { in: ["INACTIVE", "CLOSED"] } } }),
        ]);

        // 2. Category breakdown
        const categoryStats = await prisma.business.groupBy({
            by: ["category"],
            where: whereClause,
            _count: { id: true },
            orderBy: { _count: { id: "desc" } }
        });

        const categoryBreakdown = categoryStats.map(stat => ({
            category: stat.category || "Tidak Dikategorikan",
            count: stat._count.id
        }));

        // 3. Daily activity (last 7 days)
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
        sevenDaysAgo.setHours(0, 0, 0, 0);

        const dailyStats = await prisma.business.groupBy({
            by: ["createdAt"],
            where: {
                ...whereClause,
                createdAt: { gte: sevenDaysAgo }
            },
            _count: { id: true }
        });

        // Generate array for last 7 days
        const dailyActivity: { date: string; count: number }[] = [];
        for (let i = 6; i >= 0; i--) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            const dateStr = date.toISOString().split("T")[0];

            const dayCount = dailyStats
                .filter(stat => stat.createdAt.toISOString().startsWith(dateStr))
                .reduce((sum, stat) => sum + stat._count.id, 0);

            dailyActivity.push({
                date: dateStr,
                count: dayCount
            });
        }

        // 4. SLS Coverage
        const slsStats = await prisma.business.groupBy({
            by: ["slsCode"],
            where: {
                ...whereClause,
                slsCode: { not: null }
            },
            _count: { id: true },
            orderBy: { _count: { id: "desc" } },
            take: 10
        });

        // Get SLS names
        const slsCodes = slsStats.map(s => s.slsCode).filter(Boolean) as string[];
        const slsBoundaries = await prisma.sLSBoundary.findMany({
            where: { slsCode: { in: slsCodes } },
            select: { slsCode: true, slsName: true, desa: true }
        });

        const slsMap = new Map(slsBoundaries.map(s => [s.slsCode, s]));
        const slsCoverage = slsStats.map(stat => ({
            slsCode: stat.slsCode || "",
            slsName: slsMap.get(stat.slsCode || "")?.slsName || "Unknown",
            desa: slsMap.get(stat.slsCode || "")?.desa || "",
            count: stat._count.id
        }));

        // 5. Team stats (SUPERVISOR only)
        let teamStats: { memberId: string; memberName: string; totalBusinesses: number }[] | undefined;

        if (userRole === "SUPERVISOR" && showTeam) {
            const memberStats = await prisma.business.groupBy({
                by: ["userId"],
                where: whereClause,
                _count: { id: true }
            });

            const memberIds = memberStats.map(m => m.userId);
            const members = await prisma.user.findMany({
                where: { id: { in: memberIds } },
                select: { id: true, name: true }
            });

            const memberMap = new Map(members.map(m => [m.id, m.name]));
            teamStats = memberStats.map(stat => ({
                memberId: stat.userId,
                memberName: memberMap.get(stat.userId) || "Unknown",
                totalBusinesses: stat._count.id
            })).sort((a, b) => b.totalBusinesses - a.totalBusinesses);
        }

        return NextResponse.json({
            totalBusinesses,
            syncedBusinesses: totalBusinesses, // All server data is synced
            activeBusinesses,
            closedBusinesses,
            categoryBreakdown,
            dailyActivity,
            slsCoverage,
            ...(teamStats && { teamStats })
        });

    } catch (error) {
        console.error("Error fetching profile stats:", error);
        return NextResponse.json(
            { error: "Gagal mengambil statistik" },
            { status: 500 }
        );
    }
}
