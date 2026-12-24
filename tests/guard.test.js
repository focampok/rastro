import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { replaceOrigins } from "../scripts/origins.mjs";
import { ActionRegistry } from "../public/runtime/actions.js";
import {
  createGuard,
  createMemoryStore,
  decide,
  ensureAgentIdentity,
  loadPolicy,
} from "../public/rastro-core/index.js";

const SITE = "http://localhost:5173";
const PARTNER = "http://localhost:5174";
const origins = { RASTRO_ORIGIN: SITE, PARTNER_ORIGIN: PARTNER };
const manifest = JSON.parse(replaceOrigins(readFileSync("public/agent-manifest.json", "utf8"), origins));
const policy = JSON.parse(replaceOrigins(readFileSync("public/rastro-policy.json", "utf8"), origins));
const partnerManifest = JSON.parse(
  replaceOrigins(readFileSync("partner/public/agent-manifest.json", "utf8"), origins),
);
const partnerPolicy = JSON.parse(replaceOrigins(readFileSync("partner/public/rastro-policy.json", "utf8"), origins));

function request(overrides = {}) {
  return {
    action: "get_ledger_state",
    effect: "read",
    availability: "local-only",
    layer: "engine",
    direction: "local",
    targetOrigin: SITE,
    callerOrigin: null,
    agent: "rastro_desk",
    args: {},
    ...overrides,
  };
}

function decision(overrides = {}, context = {}) {
  return decide(request(overrides), { manifest, policy, siteOrigin: SITE, ...context });
}

describe("permission decision", () => {
  it("allows the local ledger read", () => {
    expect(decision().allow).toBe(true);
    expect(decision().ruleId).toBe("allow-get-ledger-state");
  });

  it("allows the simulated local write", () => {
    expect(decision({ action: "simulate_archive_request", effect: "write" }).allow).toBe(true);
  });

  it("defaults to deny for an unknown action", () => {
    const result = decision({ action: "unknown_action" });
    expect(result.allow).toBe(false);
    expect(result.ruleId).toBe("default-deny");
  });

  it("lets a deny win over a matching allow", () => {
    const result = decision({
      action: "release_record",
      effect: "write",
      direction: "outbound",
      targetOrigin: PARTNER,
    });
    expect(result.allow).toBe(false);
    expect(result.ruleId).toBe("deny-partner-writes");
  });

  it("rejects a peer outside allowed_peers", () => {
    const result = decision({
      action: "lookup_record",
      direction: "outbound",
      targetOrigin: "http://evil.example",
    });
    expect(result.allow).toBe(false);
    expect(result.ruleId).toBe("peer-not-allowed");
  });

  it("ignores a runtime-only allowed peer set", () => {
    const bareManifest = { ...manifest, allowed_peers: [] };
    const result = decide(
      request({ action: "lookup_record", direction: "outbound", targetOrigin: PARTNER }),
      { manifest: { ...bareManifest, runtimeAllowedPeers: [PARTNER] }, policy, siteOrigin: SITE },
    );
    expect(result.allow).toBe(false);
    expect(result.ruleId).toBe("peer-not-allowed");
  });

  it("accepts an open peer policy when the origin is not denied", () => {
    const openManifest = {
      ...manifest,
      allowed_peers: [],
      peer_policy: { mode: "open", deny_origins: [] },
    };
    const result = decide(
      request({ action: "lookup_record", direction: "outbound", targetOrigin: PARTNER }),
      { manifest: openManifest, policy, siteOrigin: SITE },
    );
    expect(result.allow).toBe(true);
  });

  it("rejects a denied origin in open mode", () => {
    const openManifest = {
      ...manifest,
      allowed_peers: [],
      peer_policy: { mode: "open", deny_origins: [PARTNER] },
    };
    const result = decide(
      request({ action: "lookup_record", direction: "outbound", targetOrigin: PARTNER }),
      { manifest: openManifest, policy, siteOrigin: SITE },
    );
    expect(result.allow).toBe(false);
    expect(result.ruleId).toBe("peer-not-allowed");
  });

  it("rejects an inbound caller outside allowed_peers", () => {
    const result = decision({
      action: "rastro_witness",
      effect: "write",
      direction: "inbound",
      callerOrigin: "http://evil.example",
    });
    expect(result.allow).toBe(false);
    expect(result.ruleId).toBe("peer-not-allowed");
  });

  it("denies everything when the policy is missing", () => {
    const result = decide(request(), { manifest, policy: null, siteOrigin: SITE });
    expect(result.allow).toBe(false);
    expect(result.ruleId).toBe("no-policy");
  });

  it("denies when the effect does not match any rule", () => {
    const result = decision({ action: "get_ledger_state", effect: "write" });
    expect(result.allow).toBe(false);
  });

  it("allows an inbound witness from the published partner", () => {
    const result = decision({
      action: "rastro_witness",
      effect: "write",
      direction: "inbound",
      callerOrigin: PARTNER,
      targetOrigin: SITE,
    });
    expect(result.allow).toBe(true);
    expect(result.ruleId).toBe("allow-witness-inbound");
  });

  it("allows the witness protocol outbound despite the broad partner-write deny", () => {
    const result = decision({
      action: "rastro_witness",
      effect: "write",
      direction: "outbound",
      targetOrigin: PARTNER,
    });
    expect(result.allow).toBe(true);
    expect(result.ruleId).toBe("allow-witness-outbound");
  });

  it("denies the simulated purge", () => {
    const result = decision({ action: "simulate_purge_ledger", effect: "irreversible" });
    expect(result.allow).toBe(false);
    expect(result.ruleId).toBe("deny-purge");
  });

  it("rejects a local action aimed at another origin", () => {
    const result = decision({ targetOrigin: PARTNER });
    expect(result.allow).toBe(false);
    expect(result.ruleId).toBe("target-not-local");
  });

  it("accepts the partner's inbound read and witness, and denies its inbound write", () => {
    const inbound = (overrides) =>
      decide(
        request({
          direction: "inbound",
          targetOrigin: PARTNER,
          callerOrigin: SITE,
          ...overrides,
        }),
        {
          manifest: { ...partnerManifest, siteOrigin: PARTNER },
          policy: partnerPolicy,
          siteOrigin: PARTNER,
        },
      );
    expect(inbound({ action: "lookup_record", effect: "read" }).allow).toBe(true);
    expect(inbound({ action: "rastro_witness", effect: "write" }).allow).toBe(true);
    expect(inbound({ action: "release_record", effect: "write" }).allow).toBe(false);
  });

  it("rejects any policy whose default is not deny", () => {
    const result = decide(request({ action: "unmatched" }), {
      manifest,
      policy: { version: 1, default: "allow", rules: [] },
      siteOrigin: SITE,
    });
    expect(result.allow).toBe(false);
    expect(result.ruleId).toBe("no-policy");
  });

  it("rejects an invalid default while loading the public policy", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => new Response(JSON.stringify({ default: "allow", rules: [] }), { status: 200 });
    try {
      const loaded = await loadPolicy("/rastro-policy.json");
      expect(loaded.policy).toBeNull();
      expect(loaded.error).toContain("default must be deny");
    } finally { globalThis.fetch = originalFetch; }
  });
});

describe("engine guard (layer 2)", () => {
  async function setup() {
    const store = createMemoryStore();
    await ensureAgentIdentity(store, "rastro", "rastro_desk");
    const guard = createGuard({
      manifest,
      policy,
      policyHash: "a".repeat(64),
      siteOrigin: SITE,
      store,
      network: "rastro",
      frontMan: "rastro_desk",
      agentNames: ["rastro_desk"],
      getAgentForAction: () => "rastro_desk",
    });
    const registry = new ActionRegistry();
    guard.installEngine({ actions: registry });
    return { store, guard, registry };
  }

  function register(registry, overrides, spy) {
    return registry.register(
      { base: overrides.base || SITE, network: overrides.network || "rastro" },
      {
        name: overrides.name,
        description: "test action",
        effect: overrides.effect,
        availability: overrides.availability || "local-only",
        callerOrigins: overrides.callerOrigins || [],
        inputSchema: overrides.inputSchema || {
          type: "object",
          properties: {},
          additionalProperties: false,
        },
        execute: async () => {
          spy.executed += 1;
          return { ok: true };
        },
      },
    );
  }

  it("blocks before confirm and execute, and records a signed entry", async () => {
    const { store, registry } = await setup();
    const spy = { executed: 0 };
    let confirmed = false;
    const ref = register(
      registry,
      {
        name: "release_record",
        effect: "write",
        availability: "bridge",
        base: PARTNER,
        network: "partner_archive",
        callerOrigins: [SITE],
        inputSchema: {
          type: "object",
          properties: { id: { type: "string" } },
          required: ["id"],
          additionalProperties: false,
        },
      },
      spy,
    );
    const plan = registry.prepare({ kind: "action", action: ref, arguments: { id: "SIM" } });
    const receipts = await registry.execute(plan, async () => {
      confirmed = true;
      return true;
    }, "inv-1");
    expect(receipts[0].status).toBe("blocked");
    expect(receipts[0].rule).toBe("deny-partner-writes");
    expect(confirmed).toBe(false);
    expect(spy.executed).toBe(0);

    const record = (await store.getAllAgents())[0];
    const entries = await store.getEntries(record.did);
    expect(entries.some((entry) => entry.what === "action blocked release_record")).toBe(true);
  });

  it("executes an allowed read and an allowed write through the real registry", async () => {
    const { store, registry } = await setup();
    const readSpy = { executed: 0 };
    const writeSpy = { executed: 0 };
    let confirms = 0;
    const confirm = async () => {
      confirms += 1;
      return true;
    };
    const readRef = register(registry, { name: "get_ledger_state", effect: "read" }, readSpy);
    const writeRef = register(
      registry,
      { name: "simulate_archive_request", effect: "write" },
      writeSpy,
    );

    const readReceipts = await registry.execute(
      registry.prepare({ kind: "action", action: readRef, arguments: {} }),
      confirm,
      "inv-2",
    );
    const writeReceipts = await registry.execute(
      registry.prepare({ kind: "action", action: writeRef, arguments: {} }),
      confirm,
      "inv-3",
    );
    expect(readReceipts[0].status).toBe("succeeded");
    expect(writeReceipts[0].status).toBe("succeeded");
    expect(readSpy.executed).toBe(1);
    expect(writeSpy.executed).toBe(1);
    expect(confirms).toBe(2);

    const record = (await store.getAllAgents())[0];
    const entries = await store.getEntries(record.did);
    expect(entries.some((entry) => entry.what === "action allowed simulate_archive_request")).toBe(true);
  });

  it("fails closed when the hook is missing or changed", () => {
    const guard = createGuard({
      manifest,
      policy,
      policyHash: "a".repeat(64),
      siteOrigin: SITE,
      store: createMemoryStore(),
      network: "rastro",
      frontMan: "rastro_desk",
      agentNames: ["rastro_desk"],
    });
    expect(guard.installEngine({ actions: {} })).toBe(false);
    expect(guard.status.hookInstalled).toBe(false);

    const guard2 = createGuard({
      manifest,
      policy,
      policyHash: "a".repeat(64),
      siteOrigin: SITE,
      store: createMemoryStore(),
      network: "rastro",
      frontMan: "rastro_desk",
      agentNames: ["rastro_desk"],
    });
    expect(guard2.installEngine({ actions: { execute: 42 } })).toBe(false);
    expect(guard2.status.mode).toBe("inactive");
  });

  it("marks a changed plan inactive and denies later calls", async () => {
    const { guard, registry } = await setup();
    expect(await registry.execute({}, async () => true, "bad-plan")).toBeNull();
    expect(guard.status.mode).toBe("inactive");
    const spy = { executed: 0 };
    const ref = register(registry, { name: "get_ledger_state", effect: "read" }, spy);
    const receipts = await registry.execute(registry.prepare({ kind: "action", action: ref, arguments: {} }), async () => true, "later-plan");
    expect(receipts[0].status).toBe("blocked");
    expect(spy.executed).toBe(0);
  });

  it("fails closed when persistence fails, then recovers when the store works", async () => {
    const { store, guard, registry } = await setup();
    const originalAdd = store.addEntry.bind(store);
    store.addEntry = async () => { const error = new Error("quota exceeded"); error.name = "QuotaExceededError"; throw error; };
    const spy = { executed: 0 };
    const ref = register(registry, { name: "simulate_archive_request", effect: "write" }, spy);
    let receipts = await registry.execute(registry.prepare({ kind: "action", action: ref, arguments: {} }), async () => true, "quota");
    expect(receipts[0]).toMatchObject({ status: "blocked", rule: "log-unavailable", auditPersisted: false });
    expect(spy.executed).toBe(0);
    const deniedRef = register(registry, { name: "release_record", effect: "write", base: PARTNER, network: "partner_archive" }, spy);
    receipts = await registry.execute(registry.prepare({ kind: "action", action: deniedRef, arguments: {} }), async () => true, "denied-quota");
    expect(receipts[0]).toMatchObject({ status: "blocked", auditPersisted: false });
    store.addEntry = originalAdd;
    receipts = await registry.execute(registry.prepare({ kind: "action", action: ref, arguments: {} }), async () => true, "recovered");
    expect(receipts[0].status).toBe("succeeded");
    expect(spy.executed).toBe(1);
  });

  it("wrapExecute guards local, inbound and witness calls and fails closed without a policy", async () => {
    const store = createMemoryStore();
    await ensureAgentIdentity(store, "partner_archive", "partner_desk");
    const guard = createGuard({ manifest: partnerManifest, policy: partnerPolicy, siteOrigin: PARTNER, store, network: "partner_archive", frontMan: "partner_desk" });
    let executed = 0;
    const local = guard.wrapExecute(async () => { executed += 1; return { ok: true }; }, { name: "lookup_record", effect: "read" });
    expect((await local({})).ok).toBe(true);
    const denied = guard.wrapExecute(async () => { executed += 1; }, { name: "release_record", effect: "write" });
    expect((await denied({}, { callerOrigin: SITE })).blocked).toBe(true);
    const witness = guard.wrapExecute(async () => { executed += 1; return { ok: true }; }, { name: "rastro_witness", effect: "write" });
    expect((await witness({}, { callerOrigin: SITE })).ok).toBe(true);
    const noPolicy = createGuard({ manifest: partnerManifest, policy: null, siteOrigin: PARTNER, store, network: "partner_archive", frontMan: "partner_desk" });
    expect(noPolicy.status.mode).toBe("deny-all");
    expect((await noPolicy.wrapExecute(async () => { executed += 1; }, { name: "lookup_record", effect: "read" })({})).blocked).toBe(true);
    expect(executed).toBe(2);
  });
});
