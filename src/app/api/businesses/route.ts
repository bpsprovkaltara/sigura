import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { MOCK_BUSINESSES } from "@/lib/mock-data";
import { KBLICategory } from "@prisma/client";

const isDemoMode = process.env.DEMO_MODE === "true";

// Valid KBLI 2025 categories
const VALID_KBLI_CATEGORIES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U'] as const;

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
    let session;
    try {
      session = await getServerSession(authOptions);
    } catch (sessionError) {
      console.error("❌ Session error:", sessionError);
      return NextResponse.json(
        { error: "Gagal memverifikasi sesi", details: String(sessionError) },
        { status: 500 }
      );
    }

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let body;
    try {
      body = await req.json();
    } catch (parseError) {
      console.error("❌ JSON parse error:", parseError);
      return NextResponse.json(
        { error: "Invalid JSON body", details: String(parseError) },
        { status: 400 }
      );
    }
    console.log("📥 Received business data:", JSON.stringify(body, null, 2));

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

    // Validation for required fields (ownerName, category, kbli are optional)
    if (!name || !address || !businessActivity) {
      console.error("❌ Missing required fields:", { name, address, businessActivity });
      return NextResponse.json(
        { error: "Data tidak lengkap: nama, alamat, dan kegiatan usaha wajib diisi" },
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
    let prisma;
    try {
      const prismaModule = await import("@/lib/prisma");
      prisma = prismaModule.prisma;
    } catch (prismaError) {
      console.error("❌ Prisma import error:", prismaError);
      return NextResponse.json(
        { error: "Database connection failed", details: String(prismaError) },
        { status: 500 }
      );
    }

    // Prepare data with proper type handling
    const businessData = {
      name,
      commercialName: commercialName || "-",
      ownerName: ownerName || "-",
      address,
      phone: phone || null,
      whatsapp: whatsapp || null,
      email: email || null,
      website: website || null,
      businessActivity,
      products: products || "-",
      nib: nib || null,
      category: category && VALID_KBLI_CATEGORIES.includes(category) ? category as KBLICategory : null,
      kbli: kbli || null,
      status: status || "ACTIVE",
      yearEstablished: yearEstablished ? Number(yearEstablished) : null,
      latitude: Number(latitude),
      longitude: Number(longitude),
      accuracy: Number(accuracy) || 0,
      photoBlob: photoBlob || null,
      photoUrl: photoUrl || null,
      slsCode: slsCode || null,
      userId: session.user.id,
      syncedAt: new Date(),
    };

    console.log("💾 Creating business with data:", JSON.stringify(businessData, null, 2));

    let business;
    try {
      business = await prisma.business.create({
        data: businessData,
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
    } catch (dbError: unknown) {
      console.error("❌ Database create error:", dbError);
      const errorDetails = dbError instanceof Error ? dbError.message : String(dbError);
      // Check for Prisma-specific errors
      const prismaError = dbError as { code?: string; meta?: unknown };
      return NextResponse.json(
        {
          error: "Gagal menyimpan data ke database",
          details: errorDetails,
          code: prismaError.code,
          meta: prismaError.meta
        },
        { status: 500 }
      );
    }

    console.log("✅ Business created:", business.id);
    return NextResponse.json(business, { status: 201 });
  } catch (error) {
    console.error("❌ Unexpected error creating business:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: "Terjadi kesalahan tidak terduga", details: errorMessage },
      { status: 500 }
    );
  }
}
