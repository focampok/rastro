import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const root = fileURLToPath(new URL(".", import.meta.url));
const publicDir = fileURLToPath(new URL("./public", import.meta.url));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Security-Policy": "require-trusted-types-for 'script'; trusted-types agentify-website",
};

export default defineConfig({
  // Origen par (sitio de demostración): http://localhost:5174
  root,
  publicDir,
  server: {
    port: 5174,
    strictPort: true,
    headers: corsHeaders,
  },
  preview: {
    port: 5174,
    strictPort: true,
    headers: corsHeaders,
  },
  build: {
    outDir: resolve(root, "../dist-partner"),
    emptyOutDir: true,
  },
});
