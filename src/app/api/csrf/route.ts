import { NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  applyCsrfCookies,
  createCsrfBundle,
} from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const existingSessionId = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const { sessionId, csrfToken, issuedAt } = createCsrfBundle(existingSessionId);

  const response = NextResponse.json(
    {
      csrfToken,
      issuedAt,
      protection: "hmac-double-submit-samesite-strict",
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    }
  );

  applyCsrfCookies(response, sessionId, csrfToken, req);
  return response;
}
