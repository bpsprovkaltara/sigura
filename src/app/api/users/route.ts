import { NextRequest, NextResponse } from "next/server";
import { currentActorOrNull } from "@/application/composition/auth";
import { users } from "@/application/composition/users";
import { AppError } from "@/core/errors/app-error";

const unauthorized = () => NextResponse.json({ error: "Unauthorized" }, { status: 401 });
const forbidden = () => NextResponse.json({ error: "Forbidden" }, { status: 403 });
const badRequest = (error: string) => NextResponse.json({ error }, { status: 400 });

/** Pesan API ini berbahasa Inggris; core memberi field yang bentrok atau tidak valid. */
const conflictMessage = (error: AppError) =>
  error.details?.field === "nip" ? "NIP already exists" : "Email already exists";
const VALIDATION_MESSAGES: Record<string, string> = {
  email: "Invalid email format",
  password: "Password must be at least 6 characters",
  role: "Invalid role",
};

export async function GET() {
  try {
    const actor = await currentActorOrNull();
    if (!actor) return unauthorized();
    return NextResponse.json(await users().list(actor));
  } catch (error) {
    if (error instanceof AppError && error.code === "FORBIDDEN") return forbidden();
    console.error("Error fetching users:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan server" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await currentActorOrNull();
    if (!actor) return unauthorized();
    // Gate sebelum body dibaca: selain ADMIN tidak melihat hasil validasi apa pun.
    if (actor.role !== "ADMIN") return forbidden();

    const body = await req.json();
    const { name, email, password, role, phone, nip, isActive } = body;

    if (!name || !email || !password) return badRequest("Name, email, and password are required");

    const newUser = await users().register(actor, {
      name,
      email,
      password,
      role: role || "ENUMERATOR",
      phone: phone || null,
      nip: nip || null,
      isActive: isActive !== undefined ? isActive : true,
    });
    return NextResponse.json(newUser, { status: 201 });
  } catch (error) {
    if (error instanceof AppError && error.code === "FORBIDDEN") return forbidden();
    if (error instanceof AppError && error.code === "CONFLICT") return badRequest(conflictMessage(error));
    if (error instanceof AppError && error.code === "VALIDATION") {
      return badRequest(VALIDATION_MESSAGES[String(error.details?.field)] ?? "Invalid input");
    }
    console.error("Error creating user:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan server" },
      { status: 500 }
    );
  }
}
