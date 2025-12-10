import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { businesses } = body;

    if (!Array.isArray(businesses)) {
      return NextResponse.json(
        { error: "Invalid data format" },
        { status: 400 }
      );
    }

    const syncedBusinesses = [];
    const errors = [];

    for (const business of businesses) {
      try {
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
          latitude,
          longitude,
          accuracy,
          photoBlob,
          photoUrl,
          slsCode,
          createdAt,
        } = business;

        const created = await prisma.business.create({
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
            latitude: parseFloat(latitude),
            longitude: parseFloat(longitude),
            accuracy: parseFloat(accuracy) || 0,
            photoBlob,
            photoUrl,
            slsCode,
            userId: session.user.id,
            createdAt: createdAt ? new Date(createdAt) : new Date(),
            syncedAt: new Date(),
          },
        });

        syncedBusinesses.push({
          localId: business.id,
          serverId: created.id,
        });
      } catch (error: any) {
        errors.push({
          business: business.name,
          error: error.message,
        });
      }
    }

    return NextResponse.json({
      success: true,
      synced: syncedBusinesses.length,
      errors: errors.length,
      syncedBusinesses,
      errorDetails: errors,
    });
  } catch (error) {
    console.error("Error syncing businesses:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan server" },
      { status: 500 }
    );
  }
}
