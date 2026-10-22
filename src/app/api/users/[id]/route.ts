import { NextRequest, NextResponse } from "next/server";
import { currentActorOrNull } from "@/application/composition/auth";
import { users } from "@/application/composition/users";
import { AppError } from "@/core/errors/app-error";

const unauthorized = () => NextResponse.json({ error: "Unauthorized" }, { status: 401 });
const forbidden = () => NextResponse.json({ error: "Forbidden" }, { status: 403 });

/** Pemetaan AppError core ke kontrak API ini (pesan bahasa Inggris). */
function errorResponse(error: unknown, logLabel: string) {
    if (error instanceof AppError) {
        if (error.code === "FORBIDDEN") return forbidden();
        if (error.code === "VALIDATION") return NextResponse.json({ error: "Invalid role" }, { status: 400 });
        if (error.code === "NOT_FOUND") return NextResponse.json({ error: "User not found" }, { status: 404 });
        if (error.code === "CONFLICT") {
            const message = error.details?.field === "nip" ? "NIP already exists" : "Email already exists";
            return NextResponse.json({ error: message }, { status: 400 });
        }
    }
    console.error(logLabel, error);
    return NextResponse.json(
        { error: "Terjadi kesalahan server" },
        { status: 500 }
    );
}

export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const actor = await currentActorOrNull();
        if (!actor) return unauthorized();
        const { id } = await params;
        return NextResponse.json(await users().get(actor, id));
    } catch (error) {
        return errorResponse(error, "Error fetching user:");
    }
}

export async function PATCH(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const actor = await currentActorOrNull();
        if (!actor) return unauthorized();
        // Gate sebelum body dibaca: selain ADMIN tidak melihat hasil parsing apa pun.
        if (actor.role !== "ADMIN") return forbidden();

        const { id } = await params;
        const body = await req.json();
        const { name, email, role, phone, nip, isActive } = body;

        const updatedUser = await users().update(actor, id, {
            ...(name && { name }),
            ...(email && { email }),
            ...(role && { role }),
            ...(phone !== undefined && { phone }),
            ...(nip !== undefined && { nip }),
            ...(isActive !== undefined && { isActive }),
        });
        return NextResponse.json(updatedUser);
    } catch (error) {
        return errorResponse(error, " Error updating user:");
    }
}

export async function DELETE() {
    return NextResponse.json(
        { error: "User deletion is disabled; deactivate the account with PATCH instead" },
        { status: 405, headers: { Allow: "GET, PATCH" } }
    );
}
