import { loadConfig, type Env } from "./env";
import { postgrestDb } from "./db";
import { dodoClient } from "./dodo";
import { handleApi } from "./app";
import { errorResponse } from "./http";

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    let config;
    try {
      config = loadConfig(env);
    } catch (err) {
      console.error(err instanceof Error ? err.message : err);
      return errorResponse(err); // generic 500; the message is only in the logs
    }
    const db = postgrestDb(config.supabaseUrl, config.supabaseKey);
    const dodo = dodoClient(config.dodoBaseUrl, config.dodoApiKey, config.dodoProductId);
    const limiter = env.MUTATION_LIMITER;
    const allow = limiter ? async (key: string) => (await limiter.limit({ key })).success : undefined;
    return handleApi(request, { db, dodo, config, allow });
  },
} satisfies ExportedHandler<Env>;
