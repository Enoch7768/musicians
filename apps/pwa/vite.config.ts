import { defineConfig } from "vite";

export default defineConfig({
  // Relative URLs are required when the same build is loaded by Tauri.
  base: "./",
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
  },
  preview: {
    host: "127.0.0.1",
    port: 4173,
    strictPort: true,
  },
});
