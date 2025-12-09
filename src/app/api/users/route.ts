import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { MOCK_USERS, MOCK_BUSINESSES } from "@/lib/mock-data";

const isDemoMode = process.env.DEMO_MODE === "true";

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (session.user.role !== "ADMIN" && session.user.role !== "SUPERVISOR") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Demo mode - return mock users
    if (isDemoMode) {
      const usersWithCount = MOCK_USERS.map((user) => ({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        nip: user.nip,
        isActive: user.isActive,
        createdAt: user.createdAt,
        _count: {
          businesses: MOCK_BUSINESSES.filter((b) => b.userId === user.id).length,
        },
      }));

      return NextResponse.json(usersWithCount);
    }

    // Production mode - use database
    const { prisma } = await import("@/lib/prisma");

    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        nip: true,
        isActive: true,
        createdAt: true,
        _count: {
          select: {
            businesses: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json(users);
  } catch (error) {
    console.error("Error fetching users:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan server" },
      { status: 500 }
    );
  }
}
