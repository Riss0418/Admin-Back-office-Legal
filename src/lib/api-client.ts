"use client";

let cachedCsrfToken: string | null = null;
let csrfPromise: Promise<string> | null = null;

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: unknown;
  idempotentReplay?: boolean;

  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function generateIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `idemp_${Date.now()}_${Math.random().toString(36).slice(2, 14)}`;
}

export async function fetchCsrfToken(forceRefresh = false): Promise<string> {
  if (cachedCsrfToken && !forceRefresh) return cachedCsrfToken;
  if (csrfPromise && !forceRefresh) return csrfPromise;

  csrfPromise = fetch("/api/csrf", {
    method: "GET",
    credentials: "same-origin",
    cache: "no-store",
  })
    .then(async (res) => {
      if (!res.ok) throw new ApiError("Failed to initialize security token", res.status);
      const data = (await res.json()) as { csrfToken: string };
      cachedCsrfToken = data.csrfToken;
      return data.csrfToken;
    })
    .finally(() => {
      csrfPromise = null;
    });

  return csrfPromise;
}

export interface SecureMutationOptions {
  method: "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  idempotencyKey?: string;
  actorId?: string;
  signal?: AbortSignal;
}

export interface SecureMutationResponse<T> {
  data: T;
  replayed: boolean;
  idempotencyKey: string;
}

/**
 * Executes a mutating API call with automatic:
 * 1. Signed CSRF double-submit token header (with single auto-refresh retry on 403 CSRF_INVALID)
 * 2. Idempotency-Key header for server-side double-submit protection
 * 3. Current staff actor attribution header for audit logging
 */
export async function secureMutate<T>(
  url: string,
  options: SecureMutationOptions
): Promise<SecureMutationResponse<T>> {
  const idempotencyKey = options.idempotencyKey ?? generateIdempotencyKey();

  const attempt = async (forceRefreshCsrf: boolean) => {
    const csrfToken = await fetchCsrfToken(forceRefreshCsrf);
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "X-CSRF-Token": csrfToken,
      "Idempotency-Key": idempotencyKey,
    };
    if (options.actorId) {
      headers["X-Actor-Id"] = options.actorId;
    }

    return fetch(url, {
      method: options.method,
      credentials: "same-origin",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    });
  };

  let res = await attempt(false);

  if (res.status === 403) {
    const clone = res.clone();
    try {
      const errBody = await clone.json();
      if (errBody?.code === "CSRF_INVALID") {
        res = await attempt(true);
      }
    } catch {
      // fall through
    }
  }

  const replayed = res.headers.get("X-Idempotent-Replay") === "true";

  if (!res.ok) {
    let payload: { error?: string; code?: string; details?: unknown } = {};
    try {
      payload = await res.json();
    } catch {
      payload = { error: res.statusText || "Request failed" };
    }
    throw new ApiError(
      payload.error || "An unexpected server error occurred",
      res.status,
      payload.code,
      payload.details
    );
  }

  const data = (await res.json()) as T;
  return { data, replayed, idempotencyKey };
}

export async function apiGet<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, {
    method: "GET",
    credentials: "same-origin",
    cache: "no-store",
    signal,
  });

  if (!res.ok) {
    let payload: { error?: string; code?: string } = {};
    try {
      payload = await res.json();
    } catch {
      payload = { error: res.statusText || "Failed to load data" };
    }
    throw new ApiError(payload.error || "Request failed", res.status, payload.code);
  }

  return (await res.json()) as T;
}
