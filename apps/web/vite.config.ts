import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    /** Resolve workspace packages to TypeScript source so dev works without building parser/types dist first. */
    alias: {
      "@promptly/parser": path.resolve(__dirname, "../../packages/parser/src/index.ts"),
      "@promptly/types": path.resolve(__dirname, "../../packages/types/src/index.ts"),
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/v1": {
        target: "http://127.0.0.1:3333",
        changeOrigin: true,
      },
      "/health": { target: "http://127.0.0.1:3333", changeOrigin: true },
      "/metrics": { target: "http://127.0.0.1:3333", changeOrigin: true },
    },
  },
  /** Same proxy for `vite preview` so /health and /v1 reach the API (avoids bogus “old API” warnings). */
  preview: {
    proxy: {
      "/v1": { target: "http://127.0.0.1:3333", changeOrigin: true },
      "/health": { target: "http://127.0.0.1:3333", changeOrigin: true },
      "/metrics": { target: "http://127.0.0.1:3333", changeOrigin: true },
    },
  },
});
