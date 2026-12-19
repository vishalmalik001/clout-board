import { ApiError, HTTP_STATUS, GENERIC_MESSAGES } from "../../src/contracts/errors";
import type { ApiErrorEnvelope } from "../../src/contracts/errors";

const BASE_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  // No API response is cached for now: after paying, a visitor must see the new total immediately.
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: BASE_HEADERS });
}

export function noContent(): Response {
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}

/** Maps any error to the public envelope. Only ApiErrors carry their message; everything else is generic. */
export function errorResponse(err: unknown): Response {
  if (err instanceof ApiError && err.code in HTTP_STATUS) {
    const status = err.status ?? HTTP_STATUS[err.code as keyof typeof HTTP_STATUS];
    const message = status >= 500 ? GENERIC_MESSAGES.INTERNAL_ERROR : err.message;
    return json({ error: { code: status >= 500 ? "INTERNAL_ERROR" : err.code, message } } satisfies ApiErrorEnvelope, status);
  }
  return json({ error: { code: "INTERNAL_ERROR", message: GENERIC_MESSAGES.INTERNAL_ERROR } } satisfies ApiErrorEnvelope, 500);
}

export function badRequest(message: string): ApiError {
  return new ApiError("VALIDATION_FAILED", message, 400);
}

/** Reads a JSON body with a hard size cap. */
export async function readJson(request: Request, maxBytes = 4096): Promise<unknown> {
  const text = await readText(request, maxBytes);
  try {
    return JSON.parse(text);
  } catch {
    throw badRequest("The request body must be JSON.");
  }
}

export async function readText(request: Request, maxBytes: number): Promise<string> {
  const declared = Number(request.headers.get("Content-Length") ?? "0");
  if (declared > maxBytes) throw badRequest("The request body is too large.");
  const text = await request.text();
  if (new TextEncoder().encode(text).length > maxBytes) throw badRequest("The request body is too large.");
  return text;
}

/** Mutations from the browser must come from our own site. */
export function requireSameOrigin(request: Request, publicOrigin: string): void {
  const origin = request.headers.get("Origin");
  if (origin !== publicOrigin) throw new ApiError("FORBIDDEN", "Request not allowed.", 403);
}
