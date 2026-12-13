import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:4000",
      "/uploads": "http://localhost:4000",
      "/sitemap.xml": "http://localhost:4000",
      "/robots.txt": "http://localhost:4000",
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: (id: string) => (id.includes("node_modules/recharts") || id.includes("node_modules/d3-") ? "charts" : undefined),
      },
    },
  },
});
