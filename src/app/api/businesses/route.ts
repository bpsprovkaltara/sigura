import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { MOCK_BUSINESSES } from "@/lib/mock-data";

const isDemoMode = process.env.DEMO_MODE === "true";

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Demo mode - return mock data
    if (isDemoMode) {
      const { searchParams } = new URL(req.url);
      const userId = searchParams.get("userId");
      const slsCode = searchParams.get("slsCode");

      let filteredBusinesses = [...MOCK_BUSINESSES];

      if (session.user.role === "ENUMERATOR") {
        filteredBusinesses = filteredBusinesses.filter(
          (b) => b.userId === session.user.id
        );
      } else if (userId) {
        filteredBusinesses = filteredBusinesses.filter((b) => b.userId === userId);
      }

      if (slsCode) {
        filteredBusinesses = filteredBusinesses.filter((b) => b.slsCode === slsCode);
      }

      return NextResponse.json(filteredBusinesses);
    }

    // Production mode - use database
    const { prisma } = await import("@/lib/prisma");
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");
    const slsCode = searchParams.get("slsCode");

    let where: any = {};

    if (session.user.role === "ENUMERATOR") {
      where.userId = session.user.id;
    } else if (userId) {
      where.userId = userId;
    }

    if (slsCode) {
      where.slsCode = slsCode;
    }

    const businesses = await prisma.business.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json(businesses);
  } catch (error) {
    console.error("Error fetching businesses:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan server" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const {
      name,
      commercialName,
      ownerName,
      address,
      phone,
      whatsapp,
      email,
      website,
      businessActivity,
      products,
      nib,
      category,
      kbli,
      status,
      yearEstablished,
      latitude,
      longitude,
      accuracy,
      photoBlob,
      photoUrl,
      slsCode,
    } = body;

    // validation for required fields
    // ownerName, category, and kbli are now optional
    if (!name || !address || !businessActivity || !status) {
      return NextResponse.json(
        { error: "Data tidak lengkap" },
        { status: 400 }
      );
    }

    // Demo mode - just return success
    if (isDemoMode) {
      const mockBusiness = {
        id: `mock-biz-${Date.now()}`,
        name,
        commercialName,
        ownerName,
        address,
        phone,
        whatsapp,
        email,
        website,
        businessActivity,
        products,
        nib,
        category,
        kbli,
        status,
        yearEstablished: yearEstablished ? parseInt(yearEstablished) : undefined,
        latitude: parseFloat(latitude),
        longitude: parseFloat(longitude),
        accuracy: parseFloat(accuracy) || 0,
        photoBlob,
        photoUrl,
        slsCode,
        userId: session.user.id,
        createdAt: new Date(),
        updatedAt: new Date(),
        syncedAt: new Date(),
        user: {
          id: session.user.id,
          name: session.user.name || "",
          email: session.user.email || "",
        },
      };

      return NextResponse.json(mockBusiness, { status: 201 });
    }

    // Production mode - use database
    const { prisma } = await import("@/lib/prisma");

    const business = await prisma.business.create({
      data: {
        name,
        commercialName,
        ownerName,
        address,
        phone,
        whatsapp,
        email,
        website,
        businessActivity,
        products,
        nib,
        category,
        kbli,
        status,
        yearEstablished: yearEstablished ? parseInt(yearEstablished as string) : null,
        latitude: parseFloat(latitude),
        longitude: parseFloat(longitude),
        accuracy: parseFloat(accuracy) || 0,
        photoBlob,
        photoUrl,
        slsCode,
        userId: session.user.id,
        syncedAt: new Date(),
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    return NextResponse.json(business, { status: 201 });
  } catch (error) {
    console.error("Error creating business:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan server" },
      { status: 500 }
    );
  }
}
