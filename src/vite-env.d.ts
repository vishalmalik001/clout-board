/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "mock" (default) | "http". Public build-time value; never put secrets in VITE_* variables. */
  readonly VITE_API_MODE?: string;
  /** Same-origin API prefix used in http mode. Default "/api". */
  readonly VITE_API_BASE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
