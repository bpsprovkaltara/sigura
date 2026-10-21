import { NextRequest, NextResponse } from "next/server";
import { submissionRateLimiter, getClientIp } from "@/lib/rate-limit";
import { publicSubmitEnvelopeSchema } from "@/modules/submissions/schema";
import { submissions } from "@/application/composition/submissions";

/** Submission publik (self-submission) — tanpa session, rate-limited per IP. */
export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rateLimit = await submissionRateLimiter.limit(`submission:${ip}`);
  if (!rateLimit.success) {
    return NextResponse.json(
      { error: "Terlalu banyak submission, coba lagi nanti." },
      { status: 429, headers: { "Retry-After": Math.ceil((rateLimit.reset - Date.now()) / 1000).toString() } }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body bukan JSON valid" }, { status: 400 });
  }

  const parsed = publicSubmitEnvelopeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Envelope tidak valid", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const result = await submissions().submitPublic(parsed.data);
  if (!result.success) {
    return NextResponse.json({ error: result.error, details: result.details }, { status: result.status });
  }

  return NextResponse.json({ submissionId: result.submissionId, areaCode: result.areaCode }, { status: 201 });
}
