import { readFile, readdir, writeFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";

export function validateOrigins(env = process.env, command = "serve") {
  const values = {
    RASTRO_ORIGIN: env.RASTRO_ORIGIN || "http://localhost:5173",
    PARTNER_ORIGIN: env.PARTNER_ORIGIN || "http://localhost:5174",
  };
  for (const [name, value] of Object.entries(values)) {
    let url;
    try { url = new URL(value); } catch { throw new Error(`${name} must be an http(s) origin without path, query, or fragment`); }
    if (!["http:", "https:"].includes(url.protocol) || !url.hostname || url.username || url.password || url.pathname !== "/" || url.search || url.hash || value.endsWith("/")) {
      throw new Error(`${name} must be an http(s) origin without trailing slash, path, query, or fragment`);
    }
    if (command === "build" && url.protocol !== "https:" && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
      throw new Error(`${name} must use https in production builds (localhost is allowed for preview)`);
    }
  }
  if (values.RASTRO_ORIGIN === values.PARTNER_ORIGIN) throw new Error("RASTRO_ORIGIN and PARTNER_ORIGIN must be different origins");
  return values;
}

export function replaceOrigins(text, values) {
  return text.replaceAll("__RASTRO_ORIGIN__", values.RASTRO_ORIGIN).replaceAll("__PARTNER_ORIGIN__", values.PARTNER_ORIGIN);
}

const MARKER_FILES = new Set([
  "agent-manifest.json",
  "rastro-policy.json",
  "rastro.network.json",
  "bridge/bridge-actions.js",
]);

export function markerContentType(pathname) {
  const extension = extname(pathname);
  if (extension === ".json") return "application/json; charset=utf-8";
  if (extension === ".js" || extension === ".mjs") return "text/javascript; charset=utf-8";
  return null;
}

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await walk(path)); else out.push(path);
  }
  return out;
}

export function originsPlugin(root, publicDir) {
  let values;
  let isBuild = false;
  return {
    name: "rastro-origins",
    configResolved(config) { values = validateOrigins(process.env, config.command); isBuild = config.command === "build"; },
    transform(code, id) {
      const sourceModule = id.startsWith(`${resolve(root)}/src/`) || id === join(resolve(root), "main.js");
      if (!sourceModule) return null;
      return code
        .replaceAll("__RASTRO_ORIGIN__", values.RASTRO_ORIGIN)
        .replaceAll("__PARTNER_ORIGIN__", values.PARTNER_ORIGIN);
    },
    transformIndexHtml(html) { return replaceOrigins(html, values); },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        try {
          const pathname = decodeURIComponent(new URL(req.url, "http://vite.local").pathname);
          const file = resolve(publicDir, `.${pathname}`);
          const relative = pathname.replace(/^\/+/, "");
          const contentType = markerContentType(pathname);
          const publicRoot = resolve(publicDir);
          if (!file.startsWith(`${publicRoot}/`) || !pathname.startsWith("/") || !contentType || !MARKER_FILES.has(relative)) return next();
          const source = await readFile(file, "utf8");
          if (!source.includes("__RASTRO_ORIGIN__") && !source.includes("__PARTNER_ORIGIN__")) return next();
          const body = replaceOrigins(source, values);
          res.setHeader("Content-Type", contentType);
          res.end(body);
        } catch { next(); }
      });
    },
    async closeBundle() {
      if (!isBuild) return;
      const partnerRoot = root.replace(/\/$/, "").endsWith("/partner");
      const outDir = resolve(root, partnerRoot ? (process.env.PARTNER_OUT_DIR || "../dist-partner") : (process.env.RASTRO_OUT_DIR || "dist"));
      for (const file of await walk(outDir)) {
        if (file.includes(`${join("public", "runtime")}/`) || file.includes(`${join("runtime")}/`)) continue;
        const ext = extname(file);
        if (![".html", ".js", ".json"].includes(ext)) continue;
        let body = replaceOrigins(await readFile(file, "utf8"), values);
        if (body.includes("__RASTRO_ORIGIN__") || body.includes("__PARTNER_ORIGIN__")) throw new Error(`Unreplaced origin marker in ${file}`);
        await writeFile(file, body);
      }
    },
  };
}
