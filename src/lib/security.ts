import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";

export const SESSION_COOKIE_NAME = "vl_sid";
export const CSRF_COOKIE_NAME = "vl_csrf";
export const CSRF_HEADER_NAME = "x-csrf-token";
export const IDEMPOTENCY_HEADER_NAME = "idempotency-key";

// Stable per-process fallback secret; in production set CSRF_SECRET in environment variables.
const globalForSec = globalThis as unknown as {
  __vlCsrfSecret?: string;
  __vlIdempotency?: Map<string, IdempotencyEntry>;
};

const CSRF_SECRET =
  process.env.CSRF_SECRET ||
  (globalForSec.__vlCsrfSecret ??= crypto.randomBytes(32).toString("hex"));

interface IdempotencyEntry {
  status: "in_flight" | "completed";
  payloadHash: string;
  httpStatus?: number;
  responseBody?: unknown;
  createdAt: number;
  expiresAt: number;
  replayCount: number;
}

const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

function getIdempotencyStore(): Map<string, IdempotencyEntry> {
  if (!globalForSec.__vlIdempotency) {
    globalForSec.__vlIdempotency = new Map();
  }
  // Prune expired entries opportunistically
  const now = Date.now();
  for (const [k, v] of globalForSec.__vlIdempotency.entries()) {
    if (v.expiresAt < now) {
      globalForSec.__vlIdempotency.delete(k);
    }
  }
  return globalForSec.__vlIdempotency;
}

function signNonce(sessionId: string, nonce: string): string {
  return crypto
    .createHmac("sha256", CSRF_SECRET)
    .update(`${sessionId}:${nonce}`)
    .digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function createCsrfBundle(existingSessionId?: string): {
  sessionId: string;
  csrfToken: string;
  issuedAt: string;
} {
  const sessionId =
    existingSessionId && existingSessionId.length >= 16
      ? existingSessionId
      : crypto.randomBytes(24).toString("base64url");
  const nonce = crypto.randomBytes(16).toString("base64url");
  const signature = signNonce(sessionId, nonce);
  const csrfToken = `${nonce}.${signature}`;
  return {
    sessionId,
    csrfToken,
    issuedAt: new Date().toISOString(),
  };
}

export function applyCsrfCookies(
  response: NextResponse,
  sessionId: string,
  csrfToken: string,
  req?: NextRequest
): void {
  const forwardedProto = req?.headers.get("x-forwarded-proto");
  const isHttps = forwardedProto
    ? forwardedProto.split(",")[0].trim() === "https"
    : req?.nextUrl.protocol === "https:";
  const secureCookie =
    isHttps || process.env.VERCEL === "1" || process.env.RENDER === "true";

  response.cookies.set(SESSION_COOKIE_NAME, sessionId, {
    httpOnly: true,
    sameSite: "strict",
    secure: secureCookie,
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  response.cookies.set(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    sameSite: "strict",
    secure: secureCookie,
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export interface CsrfValidationResult {
  valid: boolean;
  reason?: string;
}

export function validateOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // Same-origin curl/server calls without Origin still pass HMAC CSRF check
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  if (!host) return false;
  try {
    const originHost = new URL(origin).host;
    return originHost === host;
  } catch {
    return false;
  }
}

export function verifyCsrfRequest(req: NextRequest): CsrfValidationResult {
  if (!validateOrigin(req)) {
    return { valid: false, reason: "Cross-origin request rejected (Origin mismatch)." };
  }

  const sessionId = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const cookieToken = req.cookies.get(CSRF_COOKIE_NAME)?.value;
  const headerToken = req.headers.get(CSRF_HEADER_NAME);

  if (!sessionId || !cookieToken || !headerToken) {
    return {
      valid: false,
      reason: "Missing CSRF session cookie or X-CSRF-Token header.",
    };
  }

  if (!safeEqual(cookieToken, headerToken)) {
    return { valid: false, reason: "CSRF double-submit token mismatch." };
  }

  const parts = headerToken.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { valid: false, reason: "Malformed CSRF token format." };
  }

  const [nonce, providedSig] = parts;
  const expectedSig = signNonce(sessionId, nonce);
  if (!safeEqual(providedSig, expectedSig)) {
    return { valid: false, reason: "Invalid CSRF HMAC signature." };
  }

  return { valid: true };
}

export function hashPayload(payload: unknown): string {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(payload ?? {}))
    .digest("hex");
}

export type IdempotencyCheckResult =
  | { state: "proceed"; key: string; payloadHash: string }
  | { state: "missing" }
  | { state: "in_flight"; key: string }
  | { state: "mismatch"; key: string }
  | { state: "replay"; key: string; httpStatus: number; responseBody: unknown; replayCount: number };

export function beginIdempotentRequest(
  req: NextRequest,
  scope: string,
  payload: unknown
): IdempotencyCheckResult {
  const rawKey = req.headers.get(IDEMPOTENCY_HEADER_NAME)?.trim();
  if (!rawKey || rawKey.length < 8 || rawKey.length > 128) {
    return { state: "missing" };
  }

  const compositeKey = `${scope}:${rawKey}`;
  const payloadHash = hashPayload(payload);
  const store = getIdempotencyStore();
  const existing = store.get(compositeKey);

  if (existing) {
    if (existing.payloadHash !== payloadHash) {
      return { state: "mismatch", key: rawKey };
    }
    if (existing.status === "in_flight") {
      return { state: "in_flight", key: rawKey };
    }
    existing.replayCount += 1;
    return {
      state: "replay",
      key: rawKey,
      httpStatus: existing.httpStatus ?? 200,
      responseBody: existing.responseBody,
      replayCount: existing.replayCount,
    };
  }

  const now = Date.now();
  store.set(compositeKey, {
    status: "in_flight",
    payloadHash,
    createdAt: now,
    expiresAt: now + IDEMPOTENCY_TTL_MS,
    replayCount: 0,
  });

  return { state: "proceed", key: rawKey, payloadHash };
}

export function completeIdempotentRequest(
  scope: string,
  key: string,
  httpStatus: number,
  responseBody: unknown
): void {
  const store = getIdempotencyStore();
  const compositeKey = `${scope}:${key}`;
  const existing = store.get(compositeKey);
  if (existing) {
    existing.status = "completed";
    existing.httpStatus = httpStatus;
    existing.responseBody = responseBody;
  }
}

export function abortIdempotentRequest(scope: string, key: string): void {
  const store = getIdempotencyStore();
  store.delete(`${scope}:${key}`);
}

export function extractRequestMeta(req: NextRequest) {
  const forwarded = req.headers.get("x-forwarded-for");
  const ipAddress = forwarded ? forwarded.split(",")[0].trim() : "127.0.0.1";
  const userAgent = req.headers.get("user-agent")?.slice(0, 140) || "Unknown Client";
  const requestId = `req_${crypto.randomBytes(6).toString("hex")}`;
  return { ipAddress, userAgent, requestId };
}
