import { queries, type Db } from "./db";

/** Counts one unique visitor per day. Stores only a salted SHA-256; the IP and user agent are never stored. */
export async function recordVisit(db: Db, salt: string, request: Request, now = new Date()): Promise<void> {
  const ip = request.headers.get("CF-Connecting-IP") ?? "";
  const ua = request.headers.get("User-Agent") ?? "";
  if (!ip) return; // not behind Cloudflare (e.g. a direct test call): nothing to count
  const day = now.toISOString().slice(0, 10);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}|${day}|${ip}|${ua}`));
  const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  await queries.recordVisit(db, hash);
}
