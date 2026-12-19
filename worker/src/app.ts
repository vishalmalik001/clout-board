import { ApiError } from "../../src/contracts/errors";
import type { Config } from "./env";
import type { Db } from "./db";
import type { DodoClient } from "./dodo";
import { errorResponse, json, noContent, readJson, readText, requireSameOrigin } from "./http";
import * as reads from "./reads";
import { createCheckout, getOrderStatus, parseCheckout } from "./checkout";
import { handleDodoWebhook } from "./webhook";
import { recordVisit } from "./visit";

export interface Deps {
  db: Db;
  dodo: DodoClient;
  config: Config;
  now?: () => Date;
  /** Returns false when this client has made too many mutation requests recently. */
  allow?: (key: string) => Promise<boolean>;
}

async function rateLimit(request: Request, deps: Deps): Promise<void> {
  if (!deps.allow) return;
  const key = request.headers.get("CF-Connecting-IP") ?? "unknown";
  if (!(await deps.allow(key))) throw new ApiError("RATE_LIMITED", "Too many requests. Please wait a moment and try again.", 429);
}

const notFound = () => new ApiError("NOT_FOUND", "We couldn't find that.", 404);

/** Routes /api/* requests. Everything else is static assets (served before the Worker runs). */
export async function handleApi(request: Request, deps: Deps): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "");
  const method = request.method;
  const now = (deps.now ?? (() => new Date()))();
  const t = now.getTime();
  const { db } = deps;

  try {
    if (method === "GET" || method === "HEAD") {
      if (path === "/api/leaderboard") return json(await reads.getLeaderboard(db, url, t));
      if (path === "/api/search") return json(await reads.searchCreators(db, url, t));
      if (path === "/api/categories") return json(await reads.getCategoryStats(db, t));
      if (path === "/api/activity") return json(await reads.getActivity(db, url, t));
      if (path === "/api/stats") return json(await reads.getStats(db, deps.config.visitorDisplayMin));
      let m = /^\/api\/creators\/([^/]+)$/.exec(path);
      if (m) return json(await reads.getCreator(db, decodeURIComponent(m[1]), t));
      m = /^\/api\/orders\/([^/]+)$/.exec(path);
      if (m) return json(await getOrderStatus(db, decodeURIComponent(m[1])));
    }

    if (method === "POST") {
      if (path === "/api/checkout") {
        requireSameOrigin(request, deps.config.publicOrigin);
        await rateLimit(request, deps);
        const req = parseCheckout(await readJson(request));
        return json(await createCheckout(db, deps.dodo, deps.config.publicOrigin, req), 201);
      }
      if (path === "/api/visit") {
        requireSameOrigin(request, deps.config.publicOrigin);
        await rateLimit(request, deps);
        await recordVisit(db, deps.config.visitorSalt, request, now);
        return noContent();
      }
      if (path === "/api/webhooks/dodo") {
        const raw = await readText(request, 64 * 1024);
        const r = await handleDodoWebhook(db, deps.dodo, deps.config.dodoWebhookSecret, request.headers, raw, now);
        if (r.status >= 400) console.warn(`webhook rejected: ${r.note}`);
        return json({ received: r.status < 400, note: r.status < 400 ? r.note : undefined }, r.status);
      }
    }

    throw notFound();
  } catch (err) {
    if (!(err instanceof ApiError)) console.error(`api error ${method} ${path}:`, err instanceof Error ? err.message : err);
    return errorResponse(err);
  }
}
