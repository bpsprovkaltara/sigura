import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";

export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const session = await getServerSession(authOptions);

        if (!session) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        // Only ADMIN can view user details
        if (session.user.role !== "ADMIN") {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        const { prisma } = await import("@/lib/prisma");
        const { id } = await params;

        const user = await prisma.user.findUnique({
            where: { id },
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                phone: true,
                nip: true,
                isActive: true,
                createdAt: true,
                updatedAt: true,
            },
        });

        if (!user) {
            return NextResponse.json({ error: "User not found" }, { status: 404 });
        }

        return NextResponse.json(user);
    } catch (error) {
        console.error("Error fetching user:", error);
        return NextResponse.json(
            { error: "Terjadi kesalahan server" },
            { status: 500 }
        );
    }
}

export async function PATCH(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const session = await getServerSession(authOptions);

        if (!session) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        // Only ADMIN can update users
        if (session.user.role !== "ADMIN") {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        const { prisma } = await import("@/lib/prisma");
        const { id } = await params;
        const body = await req.json();
        const { name, email, role, phone, nip, isActive } = body;

        // Check if user exists
        const existingUser = await prisma.user.findUnique({
            where: { id },
        });

        if (!existingUser) {
            return NextResponse.json({ error: "User not found" }, { status: 404 });
        }

        // If email is being updated, check if it's already taken
        if (email && email !== existingUser.email) {
            const emailTaken = await prisma.user.findUnique({
                where: { email },
            });

            if (emailTaken) {
                return NextResponse.json(
                    { error: "Email already exists" },
                    { status: 400 }
                );
            }
        }

        // If NIP is being updated, check if it's already taken
        if (nip && nip !== existingUser.nip) {
            const nipTaken = await prisma.user.findUnique({
                where: { nip },
            });

            if (nipTaken) {
                return NextResponse.json(
                    { error: "NIP already exists" },
                    { status: 400 }
                );
            }
        }

        // Update user
        const updatedUser = await prisma.user.update({
            where: { id },
            data: {
                ...(name && { name }),
                ...(email && { email }),
                ...(role && { role }),
                ...(phone !== undefined && { phone: phone || null }),
                ...(nip !== undefined && { nip: nip || null }),
                ...(isActive !== undefined && { isActive }),
            },
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                phone: true,
                nip: true,
                isActive: true,
                createdAt: true,
            },
        });

        return NextResponse.json(updatedUser);
    } catch (error) {
        console.error(" Error updating user:", error);
        return NextResponse.json(
            { error: "Terjadi kesalahan server" },
            { status: 500 }
        );
    }
}

export async function DELETE() {
    return NextResponse.json(
        { error: "User deletion is disabled; deactivate the account with PATCH instead" },
        { status: 405, headers: { Allow: "GET, PATCH" } }
    );
}
