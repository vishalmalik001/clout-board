import type { Platform } from "../types";

/** Icon + text label, so platform is never conveyed by colour alone. */
export function PlatformBadge({ platform }: { platform: Platform }) {
  return (
    <span className={`badge badge--${platform.toLowerCase()}`}>
      {platform === "YouTube" ? (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path
            fillRule="evenodd"
            d="M4 3h8a3 3 0 0 1 3 3v4a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z M6.5 6v4L10 8z"
          />
        </svg>
      ) : (
        <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
          <rect x="2" y="2" width="12" height="12" rx="3.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="8" cy="8" r="2.6" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="11.6" cy="4.4" r="0.9" fill="currentColor" />
        </svg>
      )}
      {platform}
    </span>
  );
}
