import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // In http mode (VITE_API_MODE=http npm run dev), /api goes to the local Worker started with `npm run dev` in worker/.
  server: { proxy: { "/api": "http://127.0.0.1:8787" } },
});
