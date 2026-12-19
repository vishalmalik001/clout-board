const STORAGE_KEY = "cloutboard.creators.v2";

/**
 * Thin localStorage wrapper. Demo-only persistence so the board survives a
 * refresh in one browser. It is not a datastore and holds no authority.
 * The key is versioned: bump it whenever the Creator shape changes.
 */
export function loadFromStorage(): unknown {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    return null;
  }
}

export function saveToStorage(data: unknown): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Storage can fail (private mode, quota). Demo state just won't persist.
  }
}
