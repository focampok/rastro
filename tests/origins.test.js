import { describe, expect, it } from "vitest";
import { createServer } from "vite";
import { resolve } from "node:path";
import { markerContentType, originsPlugin, replaceOrigins, validateOrigins } from "../scripts/origins.mjs";

const base = { RASTRO_ORIGIN: "https://rastro.example", PARTNER_ORIGIN: "https://partner.example" };

describe("build origin configuration", () => {
  it("supplies local defaults and allows valid HTTPS production origins", () => {
    expect(validateOrigins({}, "serve")).toEqual({ RASTRO_ORIGIN: "http://localhost:5173", PARTNER_ORIGIN: "http://localhost:5174" });
    expect(validateOrigins(base, "build")).toEqual(base);
  });
  it("rejects a missing scheme, trailing slash, path, equal origins, and production HTTP", () => {
    for (const env of [
      { ...base, RASTRO_ORIGIN: "rastro.example" },
      { ...base, RASTRO_ORIGIN: "https://rastro.example/" },
      { ...base, RASTRO_ORIGIN: "https://rastro.example/site" },
      { ...base, PARTNER_ORIGIN: base.RASTRO_ORIGIN },
      { ...base, PARTNER_ORIGIN: "http://partner.example" },
    ]) expect(() => validateOrigins(env, "build")).toThrow(/origin|https|different/);
  });
  it("replaces both markers in static artefacts", () => {
    expect(replaceOrigins("__RASTRO_ORIGIN__ __PARTNER_ORIGIN__", base)).toBe("https://rastro.example https://partner.example");
  });
  it("assigns explicit MIME types only to marker file types", () => {
    expect(markerContentType("/bridge/action-bridge.html")).toBe(null);
    expect(markerContentType("/agent-manifest.json")).toBe("application/json; charset=utf-8");
    expect(markerContentType("/bridge/bridge-actions.js")).toBe("text/javascript; charset=utf-8");
    expect(markerContentType("/site-actions.js")).toBe("text/javascript; charset=utf-8");
  });
  it("serves marker assets with correct types and replaced origins in both dev origins", async () => {
    const origins = { RASTRO_ORIGIN: "http://localhost:5173", PARTNER_ORIGIN: "http://localhost:5174" };
    const configs = [
      { root: process.cwd(), publicDir: resolve("public"), peerOrigin: origins.PARTNER_ORIGIN },
      { root: resolve("partner"), publicDir: resolve("partner/public"), peerOrigin: origins.RASTRO_ORIGIN },
    ];
    for (const config of configs) {
      const server = await createServer({
        configFile: false,
        root: config.root,
        publicDir: config.publicDir,
        plugins: [originsPlugin(config.root, config.publicDir)],
        server: { host: "127.0.0.1", port: 0, strictPort: false },
        logLevel: "silent",
      });
      try {
        await server.listen();
        const address = server.httpServer.address();
        const baseUrl = `http://127.0.0.1:${address.port}`;
        const bridge = await fetch(`${baseUrl}/bridge/action-bridge.html`);
        expect(bridge.headers.get("content-type")).toMatch(/^text\/html/);
        const manifest = await fetch(`${baseUrl}/agent-manifest.json`);
        expect(manifest.headers.get("content-type")).toMatch(/^application\/json/);
        const actions = await fetch(`${baseUrl}/bridge/bridge-actions.js`);
        expect(actions.headers.get("content-type")).toMatch(/^text\/javascript/);
        const siteActions = await fetch(`${baseUrl}/site-actions.js`);
        expect(siteActions.headers.get("content-type")).toMatch(/^text\/javascript/);
        const manifestText = await manifest.text();
        expect(manifestText).not.toContain("__RASTRO_ORIGIN__");
        expect(manifestText).not.toContain("__PARTNER_ORIGIN__");
        expect(manifestText).toContain(config.peerOrigin);
      } finally {
        await server.close();
      }
    }
  });
});
