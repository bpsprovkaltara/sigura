import { NextRequest, NextResponse } from "next/server";
import { currentActorOrNull } from "@/application/composition/auth";
import { users } from "@/application/composition/users";
import { AppError } from "@/core/errors/app-error";

const unauthorized = () => NextResponse.json({ error: "Unauthorized" }, { status: 401 });

export async function POST(req: NextRequest) {
  try {
    const actor = await currentActorOrNull();
    // Gate sebelum body dibaca: selain ADMIN tidak melihat hasil validasi apa pun.
    if (actor?.role !== "ADMIN") return unauthorized();

    const body = await req.json();
    const { name, email, password, role, phone, nip } = body;

    if (!name || !email || !password) {
      return NextResponse.json(
        { error: "Nama, email, dan password wajib diisi" },
        { status: 400 }
      );
    }

    const user = await users().register(actor, { name, email, password, role: role || "ENUMERATOR", phone, nip });
    return NextResponse.json(user, { status: 201 });
  } catch (error) {
    if (error instanceof AppError && error.code === "FORBIDDEN") return unauthorized();
    if (error instanceof AppError && (error.code === "CONFLICT" || error.code === "VALIDATION")) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("Error creating user:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan server" },
      { status: 500 }
    );
  }
}
