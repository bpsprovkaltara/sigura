import { NextResponse } from "next/server";

/** Dipensiunkan (#32): satu jalur pembuatan user, POST /api/users. Body tidak dibaca. */
export async function POST() {
  return NextResponse.json({ error: "Endpoint ini dipensiunkan; gunakan POST /api/users" }, { status: 410 });
}
