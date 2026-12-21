import { describe, expect, it } from "vitest";
import { exportLedger } from "../public/rastro-core/export.js";
import { initLedger } from "../public/rastro-core/logger.js";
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
    expect(remote.permission).toContain("executed-in-caller-browser; not-signed-by-peer");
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
    expect(peer.permission).toContain("executed-in-caller-browser; not-signed-by-peer");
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
