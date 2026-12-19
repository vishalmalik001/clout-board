import type { Creator, Platform } from "../types";

/** Muted, dark-tinted palette so avatars never compete with the accent colour. */
const AVATAR_COLORS = ["#34445E", "#443460", "#2F5A4D", "#5C4A33", "#5C3447", "#2F5560", "#4F5A2F", "#444A66"];

export function formatAgo(hours: number): string {
  if (!Number.isFinite(hours)) return "";
  if (hours < 1) return "just now";
  if (hours < 24) return `${Math.floor(hours)}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function initials(handle: string): string {
  return handle.replace("@", "").slice(0, 2).toUpperCase();
}

export function colorForHandle(handle: string): string {
  let sum = 0;
  for (const char of handle) sum += char.charCodeAt(0);
  return AVATAR_COLORS[sum % AVATAR_COLORS.length];
}

export function formatCurrency(amount: number): string {
  return `$${amount.toLocaleString("en-US")}`;
}

/** 1240000 -> "1.2M", 98000 -> "98K", 9400 -> "9.4K". */
export function formatAudience(count: number): string {
  if (count >= 1_000_000) return `${trim(count / 1_000_000)}M`;
  if (count >= 10_000) return `${Math.round(count / 1000)}K`;
  if (count >= 1000) return `${trim(count / 1000)}K`;
  return String(count);
}

function trim(n: number): string {
  return n.toFixed(1).replace(/\.0$/, "");
}

export function audienceNoun(platform: Platform): string {
  return platform === "YouTube" ? "subscribers" : "followers";
}

export function audienceLabel(creator: Pick<Creator, "audience" | "platform">): string {
  if (creator.audience <= 0) return "Audience pending";
  return `${formatAudience(creator.audience)} ${audienceNoun(creator.platform)}`;
}

export function msUntilNextUtcMidnight(): number {
  const now = new Date();
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return next - now.getTime();
}

export function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}
