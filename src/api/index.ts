import { config } from "../config";
import type { ApiClient } from "./client";
import { createHttpClient } from "./http/httpClient";
import { mockClient } from "./mock/mockClient";

export type { ApiClient } from "./client";

/**
 * The active API client, chosen once from explicit configuration.
 * Default: the in-browser mock (localStorage). `VITE_API_MODE=http` selects the
 * HTTP client; there is no automatic fallback between the two.
 */
export const api: ApiClient = config.apiMode === "http" ? createHttpClient(config.apiBase) : mockClient;
