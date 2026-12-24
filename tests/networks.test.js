import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseHocon } from "../public/runtime/hocon.js";
import { AgentNetwork, validateNetwork } from "../public/runtime/kernel.js";
import { replaceOrigins } from "../scripts/origins.mjs";

const root = new URL("../", import.meta.url);

function read(path) {
  return readFileSync(new URL(path, root), "utf8");
}

function readJson(path) {
  return JSON.parse(replaceOrigins(read(path), { RASTRO_ORIGIN: "http://localhost:5173", PARTNER_ORIGIN: "http://localhost:5174" }));
}

function loadNetwork(manifest, networkPath) {
  const config = parseHocon(replaceOrigins(read(networkPath), { RASTRO_ORIGIN: "http://localhost:5173", PARTNER_ORIGIN: "http://localhost:5174" }));
  const network = new AgentNetwork(config, manifest.networks[0].name);
  return { config, network, validation: validateNetwork(network) };
}

function allKeys(value, keys = []) {
  if (Array.isArray(value)) {
    value.forEach((item) => allKeys(item, keys));
  } else if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      keys.push(key);
      allKeys(item, keys);
    }
  }
  return keys;
}

function listFiles(directory, prefix = "") {
  return readdirSync(directory, { withFileTypes: true })
    .flatMap((entry) => {
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
      const full = `${directory}/${entry.name}`;
      return entry.isDirectory() ? listFiles(full, relative) : [relative];
    })
    .sort();
}

describe("Rastro conformance assets", () => {
  const manifest = readJson("public/agent-manifest.json");
  const { config, network, validation } = loadNetwork(manifest, "public/rastro.network.json");
  const policy = readJson("public/rastro-policy.json");
  const partnerManifest = readJson("partner/public/agent-manifest.json");
  const partnerPolicy = readJson("partner/public/rastro-policy.json");

  it("publishes one resolved network with the required fields", () => {
    expect(manifest.networks).toHaveLength(1);
    const entry = manifest.networks[0];
    expect(entry.name).toBe("rastro");
    expect(entry.front_man).toBe("rastro_desk");
    expect(entry.hocon).toBe("./rastro.network.json");
    expect(manifest.deployment.mode).toBe("static");
    expect(manifest.llm_router.mock).toBe(true);
    expect(manifest.llm_router.byok_router).toBeTruthy();
  });

  it("declares the simulated partner in allowed_peers", () => {
    expect(manifest.allowed_peers).toContain("http://localhost:5174");
    expect(manifest.peer_policy.mode).toBe("closed");
  });

  it("adds x-rastro without a key, head or did", () => {
    expect(manifest["x-rastro"]).toEqual({ bitacora: true, format: "rastro-log-v1" });
    const keys = allKeys(manifest["x-rastro"]).map((key) => key.toLowerCase());
    expect(keys).not.toContain("did");
    expect(keys).not.toContain("publickey");
    expect(keys).not.toContain("head");
    expect(keys).not.toContain("key");
  });

  it("publishes the ledger read action and the guard-wrapped module", () => {
    expect(manifest.actions.version).toBe(1);
    expect(manifest.actions.module).toBe("./site-actions.js");
    expect(manifest.actions.agentTools).toContain("get_ledger_state");
    expect(manifest.actions.bridge).toBe("./bridge/action-bridge.html");
    expect(read("public/site-actions.js")).toContain("createGuardFromUrls");
    expect(read("public/site-actions.js")).toContain("simulate_archive_request");
    expect(read("public/site-actions.js")).toContain("simulate_purge_ledger");
  });

  it("validates the resolved Rastro network", () => {
    expect(validation.errors).toEqual([]);
    expect(network.name).toBe("rastro");
    expect(config.tools.length).toBeGreaterThanOrEqual(2);
    expect(network.findFrontMan()).toBe("rastro_desk");
    expect(validation.externals).toContain("http://localhost:5174/partner_archive");
  });

  it("lists the partner network and the clerk as tools of the front agent", () => {
    const front = config.tools.find((agent) => agent.name === "rastro_desk");
    expect(front.tools).toContain("rastro_clerk");
    expect(front.tools).toContain("website_get_ledger_state");
    expect(front.tools).toContain("http://localhost:5174/partner_archive");
    expect(config.link_labels["http://localhost:5174/partner_archive"]).toBeTruthy();
  });

  it("publishes a deny-by-default policy with the demo rules", () => {
    expect(policy.version).toBe(1);
    expect(policy.network).toBe("rastro");
    expect(policy.default).toBe("deny");
    const ids = policy.rules.map((rule) => rule.id);
    expect(ids).toContain("deny-partner-writes");
    expect(ids).toContain("deny-purge");
    expect(ids).toContain("allow-witness-outbound");
    expect(ids).toContain("allow-witness-inbound");
    expect(ids).toContain("allow-simulate-archive");
    expect(partnerPolicy.default).toBe("deny");
    expect(partnerPolicy.rules.map((rule) => rule.id)).toContain("allow-witness-inbound");
    expect(partnerPolicy.rules.map((rule) => rule.id)).toContain("deny-inbound-writes");
  });

  it("gives the partner origin a bridge for the witness action", () => {
    expect(partnerManifest.actions.version).toBe(1);
    expect(partnerManifest.actions.bridge).toBe("./bridge/action-bridge.html");
    expect(read("partner/public/bridge/bridge-actions.js")).toContain("rastro_witness");
    expect(read("public/bridge/bridge-actions.js")).toContain("rastro_witness");
    expect(read("public/bridge/bridge-actions.js")).toContain("receiveWitness");
    expect(read("partner/public/bridge/bridge-actions.js")).toContain("receiveWitness");
    expect(
      statSync(new URL("partner/public/bridge/action-bridge.html", root)).isFile(),
    ).toBe(true);
  });
});

describe("partner origin conformance assets", () => {
  const manifest = readJson("partner/public/agent-manifest.json");
  const { config, network, validation } = loadNetwork(
    manifest,
    "partner/public/partner_archive.network.json",
  );

  it("publishes its own network from its own origin", () => {
    expect(manifest.networks[0].name).toBe("partner_archive");
    expect(manifest.networks[0].front_man).toBe("partner_desk");
    expect(manifest.networks[0].hocon).toBe("./partner_archive.network.json");
    expect(manifest.allowed_peers).toContain("http://localhost:5173");
  });

  it("validates the resolved partner network", () => {
    expect(validation.errors).toEqual([]);
    expect(network.name).toBe("partner_archive");
    expect(config.tools.length).toBeGreaterThanOrEqual(2);
    expect(network.findFrontMan()).toBe("partner_desk");
    expect(validation.externals).toEqual([]);
  });

  it("keeps the legacy partner network alias byte-identical to the manifest target", () => {
    expect(read("partner/public/partner.network.json")).toBe(read("partner/public/partner_archive.network.json"));
  });
});

describe("single core, vendored runtime and static assets", () => {
  it("keeps one tracked core and no duplicate hooks", () => {
    for (const file of [
      "canonical.js",
      "id.js",
      "chain.js",
      "store.js",
      "store-memory.js",
      "logger.js",
      "redact.js",
      "receipts.js",
      "witness.js",
      "verify.js",
      "guard.js",
      "export.js",
      "index.js",
    ]) {
      expect(statSync(new URL(`public/rastro-core/${file}`, root)).isFile(), file).toBe(true);
    }
    expect(existsSync(new URL("src/rastro/hooks.js", root))).toBe(false);
    expect(existsSync(new URL("public/rastro-hooks.js", root))).toBe(false);
    expect(existsSync(new URL("partner/public/rastro-core", root))).toBe(true);
  });

  it("keeps both runtime copies identical and licensed", () => {
    const source = "public/runtime";
    const partner = "partner/public/runtime";
    expect(listFiles(new URL(`${source}/`, root).pathname)).toEqual(
      listFiles(new URL(`${partner}/`, root).pathname),
    );
    expect(statSync(new URL(`${source}/LICENSE.txt`, root)).isFile()).toBe(true);
    expect(read(`${source}/README.md`)).toContain("nsdeploy");
  });

  it("ships the action bridge and the generated partner core copy", () => {
    expect(statSync(new URL("public/bridge/action-bridge.html", root)).isFile()).toBe(true);
    expect(read("public/bridge/agent-manifest.json")).toContain("rastro");
    expect(read("partner/public/rastro-core/index.js")).toContain("receipts.js");
  });

  it("enables CORS on the public artifacts", () => {
    expect(read("public/_headers")).toContain("Access-Control-Allow-Origin: *");
    expect(read("partner/public/_headers")).toContain("Access-Control-Allow-Origin: *");
  });
});
