import type { ApiClient } from "../client";
import type {
  ActivityResponse,
  BidRequest,
  BidResponse,
  CategoriesResponse,
  ClaimRequest,
  ClaimResponse,
  CreatorProfileResponse,
  LeaderboardResponse,
  SearchResponse,
  StatsResponse,
} from "../../contracts";
import { ApiError, ENDPOINTS, GENERIC_MESSAGES, errorFromResponse } from "../../contracts";

/**
 * HTTP API client for the future Cloudflare Worker (same-origin `/api/*`).
 *
 * NOT ENABLED BY DEFAULT and no server implements these endpoints yet. It is
 * only used when VITE_API_MODE=http. If the API is unreachable, calls reject with
 * a typed ApiError; the app never falls back to mock data silently.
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
  try {
    body = await res.json();
  } catch {
    // Not JSON. Handled below.
  }

  if (!res.ok) throw errorFromResponse(res.status, body);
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

    createClaim: (input: ClaimRequest) => post<ClaimResponse>(ENDPOINTS.claims, input),
    createBid: (input: BidRequest) => post<BidResponse>(ENDPOINTS.bids, input),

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
