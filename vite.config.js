import { defineConfig } from "vite";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Security-Policy": "require-trusted-types-for 'script'; trusted-types agentify-website",
};

export default defineConfig({
  // Origen Rastro (sitio principal): http://localhost:5173
  server: {
    port: 5173,
    strictPort: true,
    headers: corsHeaders,
  },
  preview: {
    port: 5173,
    strictPort: true,
    headers: corsHeaders,
  },
  build: {
    rollupOptions: {
      input: {
        main: "index.html",
        verifier: "verifier.html",
      },
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.js"],
  },
});
