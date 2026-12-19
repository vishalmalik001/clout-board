/**
 * Error model shared by the mock client, the HTTP client and the future Worker.
 * Framework-free: no React, no DOM, no browser globals.
 */

export type ApiErrorKind = "validation" | "not_found" | "conflict" | "rate_limited" | "unexpected" | "network";

/** Every error code that may appear in an API error envelope, with its kind. */
export const ERROR_KIND = {
  INVALID_HANDLE: "validation",
  AMOUNT_TOO_LOW: "validation",
  BID_TOO_LOW: "validation",
  VALIDATION_FAILED: "validation",
  FORBIDDEN: "validation",
  NOT_FOUND: "not_found",
  CONFLICT: "conflict",
  RATE_LIMITED: "rate_limited",
  INTERNAL_ERROR: "unexpected",
  BAD_RESPONSE: "unexpected", // client-side only: a 2xx response that was not valid JSON
  NETWORK_ERROR: "network", // client-side only: no response was received
} as const satisfies Record<string, ApiErrorKind>;

export type ApiErrorCode = keyof typeof ERROR_KIND;

/** Planned HTTP status for each server-sent code (used by the future Worker; documented in API.md). */
export const HTTP_STATUS = {
  INVALID_HANDLE: 422,
  AMOUNT_TOO_LOW: 422,
  BID_TOO_LOW: 422,
  VALIDATION_FAILED: 400,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
} as const;

/** Safe, user-facing text for errors whose details must never reach the user. */
export const GENERIC_MESSAGES = {
  INTERNAL_ERROR: "Something went wrong. Please try again.",
  BAD_RESPONSE: "Something went wrong. Please try again.",
  NETWORK_ERROR: "We couldn't reach the server. Check your connection and try again.",
  RATE_LIMITED: "Too many requests. Please wait a moment and try again.",
} as const;

export interface ApiErrorBody {
  code: ApiErrorCode;
  message: string;
}

/** The only JSON shape the API returns for a failed request. */
export interface ApiErrorEnvelope {
  error: ApiErrorBody;
}

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly kind: ApiErrorKind;
  readonly status: number | undefined;

  constructor(code: ApiErrorCode, message: string, status?: number) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.kind = ERROR_KIND[code];
    this.status = status;
  }
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError;
}

/** Anything that is not already an ApiError becomes a generic one. Never leaks the original message. */
export function toApiError(value: unknown): ApiError {
  return value instanceof ApiError ? value : new ApiError("INTERNAL_ERROR", GENERIC_MESSAGES.INTERNAL_ERROR);
}

/** Validates an untrusted JSON body against the envelope shape and known codes. */
export function parseErrorEnvelope(body: unknown): ApiErrorBody | null {
  if (typeof body !== "object" || body === null) return null;
  const inner = (body as { error?: unknown }).error;
  if (typeof inner !== "object" || inner === null) return null;
  const { code, message } = inner as { code?: unknown; message?: unknown };
  if (typeof code !== "string" || typeof message !== "string") return null;
  if (!Object.prototype.hasOwnProperty.call(ERROR_KIND, code)) return null;
  return { code: code as ApiErrorCode, message };
}

/**
 * Builds an ApiError from a failed HTTP response.
 * Server-provided text is only surfaced for 4xx validation / not-found / conflict errors;
 * 5xx and rate-limit responses always use generic text so internals can never reach the UI.
 */
export function errorFromResponse(status: number, body: unknown): ApiError {
  const parsed = parseErrorEnvelope(body);
  if (status >= 500) return new ApiError("INTERNAL_ERROR", GENERIC_MESSAGES.INTERNAL_ERROR, status);
  if (status === 429) return new ApiError("RATE_LIMITED", GENERIC_MESSAGES.RATE_LIMITED, status);
  if (parsed) {
    const kind = ERROR_KIND[parsed.code];
    if (kind === "validation" || kind === "not_found" || kind === "conflict") {
      return new ApiError(parsed.code, parsed.message, status);
    }
  }
  if (status === 404) return new ApiError("NOT_FOUND", "We couldn't find that.", status);
  if (status === 409) return new ApiError("CONFLICT", "That changed while you were working. Please try again.", status);
  if (status === 400 || status === 422) return new ApiError("VALIDATION_FAILED", "That request wasn't valid.", status);
  return new ApiError("INTERNAL_ERROR", GENERIC_MESSAGES.INTERNAL_ERROR, status);
}
