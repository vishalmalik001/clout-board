import type { ApiClient } from "../client";
import type {
  ActivityResponse,
  CategoriesResponse,
  CheckoutRequest,
  CheckoutResponse,
  CreatorProfileResponse,
  OrderStatusResponse,
  LeaderboardResponse,
  SearchResponse,
  StatsResponse,
} from "../../contracts";
import { ApiError, ENDPOINTS, GENERIC_MESSAGES, errorFromResponse } from "../../contracts";

/**
 * HTTP API client for the Cloudflare Worker (same-origin `/api/*`, see worker/).
 *
 * Used when VITE_API_MODE=http (production builds; see .env.production). If the API is
 * unreachable, calls reject with a typed ApiError; the app never falls back to mock data.
 *
 * This is the only module that builds HTTP requests. Components and hooks never do.
 */

async function request<T>(base: string, path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${base}${path}`, {
      ...init,
      headers: { Accept: "application/json", ...(init?.body ? { "Content-Type": "application/json" } : {}) },
      credentials: "same-origin",
    });
  } catch {
    throw new ApiError("NETWORK_ERROR", GENERIC_MESSAGES.NETWORK_ERROR);
  }

  let body: unknown = null;
  if (res.status !== 204) {
    try {
      body = await res.json();
    } catch {
      // Not JSON. Handled below.
    }
  }

  if (!res.ok) throw errorFromResponse(res.status, body);
  if (res.status === 204) return undefined as T;
  if (body === null || typeof body !== "object") throw new ApiError("BAD_RESPONSE", GENERIC_MESSAGES.BAD_RESPONSE);
  return body as T;
}

export function createHttpClient(base: string): ApiClient {
  const get = <T>(path: string) => request<T>(base, path);
  const post = <T>(path: string, payload: unknown) =>
    request<T>(base, path, { method: "POST", body: JSON.stringify(payload) });

  return {
    async getLeaderboard(mode, category = "All") {
      const params = new URLSearchParams({ mode });
      if (category !== "All") params.set("category", category);
      return (await get<LeaderboardResponse>(`${ENDPOINTS.leaderboard}?${params}`)).creators;
    },

    async getCreator(idOrHandle) {
      try {
        return (await get<CreatorProfileResponse>(ENDPOINTS.creator(idOrHandle))).profile;
      } catch (err) {
        if (err instanceof ApiError && err.code === "NOT_FOUND") return null;
        throw err;
      }
    },

    async searchCreators(query) {
      const params = new URLSearchParams({ q: query });
      return (await get<SearchResponse>(`${ENDPOINTS.search}?${params}`)).creators;
    },

    checkout: (input: CheckoutRequest) => post<CheckoutResponse>(ENDPOINTS.checkout, input),

    getOrder: (orderId: string) => get<OrderStatusResponse>(ENDPOINTS.order(orderId)),

    async recordVisit() {
      await request<void>(base, ENDPOINTS.visit, { method: "POST" });
    },

    async getCategoryStats() {
      return (await get<CategoriesResponse>(ENDPOINTS.categories)).categories;
    },

    async getActivity(limit = 5) {
      const params = new URLSearchParams({ limit: String(limit) });
      return (await get<ActivityResponse>(`${ENDPOINTS.activity}?${params}`)).activity;
    },

    async getStats() {
      return (await get<StatsResponse>(ENDPOINTS.stats)).stats;
    },
  };
}
