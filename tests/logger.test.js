import { describe, expect, it } from "vitest";
import { exportLedger } from "../public/rastro-core/export.js";
import { appendDomainEntry, ensureAgentIdentity, initLedger } from "../public/rastro-core/logger.js";
import { didFromPublicKey, toHex } from "../public/rastro-core/id.js";
import { createMemoryStore } from "../public/rastro-core/store-memory.js";
import { verifyLog } from "../public/rastro-core/verify.js";
import { TraceBus } from "../public/runtime/trace.js";

const CANARY = "sk-RASTRO-CANARY-1234567890";

function fakeEngine(names = ["rastro_desk", "rastro_clerk"]) {
  return {
    originUrl: "http://localhost:5173",
    top: {
      network: {
        name: "rastro",
        config: { tools: names.map((name) => ({ name })) },
        findFrontMan: () => names[0],
      },
    },
  };
}

async function makeLogger(store, names) {
  const bus = new TraceBus();
  const logger = await initLedger({
    trace: bus,
    engine: fakeEngine(names),
    store,
  });
  return { bus, logger };
}

describe("LedgerLogger", () => {
  it("retries an IndexedDB ConstraintError append once", async () => {
    const store = createMemoryStore();
    let attempts = 0;
    const add = store.addEntry.bind(store);
    store.addEntry = async (entry) => {
      attempts += 1;
      if (attempts === 1) { const error = new Error("unique index conflict"); error.name = "ConstraintError"; throw error; }
      return add(entry);
    };
    const entry = await appendDomainEntry({ store, networkName: "rastro", agentName: "rastro_desk", fields: { what: "retry test" } });
    expect(entry.seq).toBe(0);
    expect(attempts).toBe(2);
  });

  it("rotates an extractable demo identity and drops its old chain", async () => {
    const store = createMemoryStore();
    const pair = await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
    const raw = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
    const did = didFromPublicKey(raw);
    await store.putAgent({ id: "rastro::rastro_desk", network: "rastro", agent: "rastro_desk", did, publicKeyRaw: raw, publicKeyHex: toHex(raw), privateKey: pair.privateKey, seq: 1, head: "f".repeat(64) });
    await store.addEntry({ did, seq: 0, timestamp: new Date().toISOString(), what: "old", permission: "", dataRef: "", why: "", prev: "0".repeat(64), hash: "f".repeat(64), signature: "" });
    const rotated = await ensureAgentIdentity(store, "rastro", "rastro_desk");
    expect(rotated.did).not.toBe(did);
    expect(rotated.privateKey.extractable).toBe(false);
    expect(rotated.rotatedAt).toBeTruthy();
    expect(await store.getEntries(did)).toEqual([]);
  });
  it("records a real TraceBus span into a verifiable export", async () => {
    const store = createMemoryStore();
    const { bus, logger } = await makeLogger(store);
    const span = bus.start("agent", { agent: "rastro_desk", origin: "localhost:5173" });
    bus.end(span, { answerChars: 4 });
    await logger.flush();

    const record = logger.getRecord("rastro_desk");
    expect(record.privateKey.extractable).toBe(false);
    const entries = await store.getEntries(record.did);
    expect(entries.length).toBeGreaterThanOrEqual(2);
    expect(entries[0].what).toContain("agent rastro_desk start");
    expect(entries[0].dataRef).toMatch(/^sha256:[0-9a-f]{64}$/);

    const exported = await exportLedger(store);
    const result = await verifyLog(exported);
    expect(result.ok).toBe(true);
  });

  it("records remote_call with the peer marker", async () => {
    const store = createMemoryStore();
    const { bus, logger } = await makeLogger(store);
    const span = bus.start("remote_call", {
      origin: "localhost:5173",
      peerOrigin: "localhost:5174",
      network: "partner_archive",
      requestPayload: { user_message: { text: "hello" } },
    });
    bus.end(span, { responsePreview: "partner answer" });
    await logger.flush();

    const exported = await exportLedger(store);
    const entries = exported.agents.flatMap((agent) => agent.entries);
    const remote = entries.find((entry) => entry.what.includes("remote call end"));
    expect(remote).toBeTruthy();
    expect(remote.permission).toContain("peer=localhost:5174");
    expect(remote.permission).not.toContain("not-signed-by-peer");
    expect(logger.latestRemoteInteraction("localhost:5174")).toBeTruthy();
  });

  it("marks partner agent spans as peer-observed, not peer-signed", async () => {
    const store = createMemoryStore();
    const { bus, logger } = await makeLogger(store);
    const span = bus.start("agent", { agent: "partner_desk", origin: "localhost:5174" });
    bus.end(span, { answerChars: 4 });
    await logger.flush();

    const exported = await exportLedger(store);
    const entries = exported.agents.flatMap((agent) => agent.entries);
    const peer = entries.find((entry) => entry.what.includes("peer:localhost:5174"));
    expect(peer).toBeTruthy();
    expect(peer.permission).toContain("peer-interaction; observed-in-caller-browser");
    expect(peer.did).toBe(logger.getRecord("rastro_desk").did);
  });

  it("never stores a canary from a reason or payload", async () => {
    const store = createMemoryStore();
    const { bus, logger } = await makeLogger(store);
    bus.note("composition_limit", { reason: `failed with ${CANARY}` });
    const span = bus.start("remote_call", {
      origin: "localhost:5173",
      peerOrigin: "localhost:5174",
      network: "partner_archive",
      requestPayload: { apiKey: CANARY, text: `hello ${CANARY}` },
    });
    bus.end(span, { responsePreview: `response ${CANARY}` });
    await logger.flush();

    const record = logger.getRecord("rastro_desk");
    const entries = await store.getEntries(record.did);
    const exported = await exportLedger(store);
    const serialized = JSON.stringify({ entries, exported });
    expect(serialized).not.toContain(CANARY);
    expect(serialized).not.toContain("otk_v1_");
    expect(serialized).not.toContain("AIza");
    expect(entries.some((entry) => entry.why.includes("[redacted]"))).toBe(true);
  });

  it("serializes two loggers over the same store without duplicate seq", async () => {
    const store = createMemoryStore();
    const a = await makeLogger(store);
    const b = await makeLogger(store);
    for (let index = 0; index < 10; index += 1) {
      const spanA = a.bus.start("agent", { agent: "rastro_desk", origin: "localhost:5173" });
      a.bus.end(spanA, { answerChars: index });
      const spanB = b.bus.start("agent", { agent: "rastro_desk", origin: "localhost:5173" });
      b.bus.end(spanB, { answerChars: index });
    }
    await Promise.all([a.logger.flush(), b.logger.flush()]);
    const record = a.logger.getRecord("rastro_desk");
    const entries = await store.getEntries(record.did);
    const sequences = entries.map((entry) => entry.seq);
    expect(new Set(sequences).size).toBe(sequences.length);
    expect(sequences).toEqual([...Array(entries.length).keys()]);
    expect((await verifyLog(await exportLedger(store))).ok).toBe(true);
  });

  it("records the policy hash at startup", async () => {
    const store = createMemoryStore();
    const { logger } = await makeLogger(store);
    const hash = "a".repeat(64);
    await logger.notePolicy(hash);
    await logger.flush();
    const record = logger.getRecord("rastro_desk");
    const entries = await store.getEntries(record.did);
    expect(entries.some((entry) => entry.what === `policy loaded sha256:${hash}`)).toBe(true);
  });
});
