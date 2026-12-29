"use client";

import * as React from "react";
import {
  ApiError,
  generateIdempotencyKey,
  secureMutate,
  SecureMutationResponse,
} from "@/lib/api-client";

interface ExecuteOptions<TBody> {
  url: string;
  method: "POST" | "PATCH" | "PUT" | "DELETE";
  body?: TBody;
  actorId?: string;
  idempotencyKey?: string;
}

/**
 * Prevents double submission on the client using a synchronous ref lock
 * (blocks rapid double-clicks before React re-renders disabled states)
 * and pairs every attempt with a unique Idempotency-Key + CSRF token.
 */
export function useGuardedMutation<TData = unknown, TBody = unknown>() {
  const inFlightRef = React.useRef(false);
  const [isPending, setIsPending] = React.useState(false);
  const [error, setError] = React.useState<ApiError | null>(null);
  const [lastIdempotencyKey, setLastIdempotencyKey] = React.useState<string | null>(null);

  const execute = React.useCallback(
    async (options: ExecuteOptions<TBody>): Promise<SecureMutationResponse<TData> | null> => {
      if (inFlightRef.current) {
        return null;
      }

      inFlightRef.current = true;
      setIsPending(true);
      setError(null);

      const key = options.idempotencyKey ?? generateIdempotencyKey();
      setLastIdempotencyKey(key);

      try {
        const result = await secureMutate<TData>(options.url, {
          method: options.method,
          body: options.body,
          actorId: options.actorId,
          idempotencyKey: key,
        });
        return result;
      } catch (err) {
        const apiErr =
          err instanceof ApiError
            ? err
            : new ApiError(err instanceof Error ? err.message : "Request failed", 500);
        setError(apiErr);
        throw apiErr;
      } finally {
        inFlightRef.current = false;
        setIsPending(false);
      }
    },
    []
  );

  const resetError = React.useCallback(() => setError(null), []);

  return { execute, isPending, error, resetError, lastIdempotencyKey };
}
