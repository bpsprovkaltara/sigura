import { NextResponse } from "next/server";

export function legacyApiGone() {
  return NextResponse.json(
    {
      error: "API_RETIRED",
      message: "Endpoint SIGURA v1 telah dihentikan. Gunakan API kegiatan dan submission v2.",
    },
    { status: 410 },
  );
}
