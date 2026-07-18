import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { submitEnvelopeSchema } from "@/modules/submissions/schema";
import { submitEnumerator } from "@/modules/submissions/submit";

/** Sync outbox enumerator — satu submission per request, session-authenticated (no rate limit). */
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Tidak diizinkan" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body bukan JSON valid" }, { status: 400 });
  }

  const parsed = submitEnvelopeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Envelope tidak valid", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const result = await submitEnumerator(parsed.data, session.user.id);
  if (!result.success) {
    return NextResponse.json({ error: result.error, details: result.details }, { status: result.status });
  }

  return NextResponse.json({ submissionId: result.submissionId, areaCode: result.areaCode }, { status: 201 });
}
