const URL_RE = /^(?:https?:\/\/)?(?:www\.|m\.)?(?:instagram\.com|youtube\.com)\/@?([A-Za-z0-9._-]+)\/?(?:[?#].*)?$/i;
const HANDLE_RE = /^@[A-Za-z0-9._-]{2,30}$/;

/**
 * Accepts "@name", "name", or an instagram.com / youtube.com profile URL and
 * returns a canonical "@name", or null when the input is not a plausible handle.
 * (Client/mock validation only — a real backend must re-validate.)
 */
export function normalizeHandle(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const fromUrl = URL_RE.exec(trimmed);
  const candidate = fromUrl ? `@${fromUrl[1]}` : trimmed.startsWith("@") ? trimmed : `@${trimmed}`;
  return HANDLE_RE.test(candidate) ? candidate : null;
}
