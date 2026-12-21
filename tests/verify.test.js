import { describe, expect, it } from "vitest";
import { canonicalize } from "../public/rastro-core/canonical.js";
import { GENESIS_PREV, sha256Hex } from "../public/rastro-core/chain.js";
import { generateIdentity, signBytes, toHex } from "../public/rastro-core/id.js";
import { verifyLog } from "../public/rastro-core/verify.js";

async function makeEntry(identity, seq, prev, what) {
  const payload = {
    did: identity.did,
    seq,
    timestamp: "2026-12-07T00:00:00.000Z",
    what,
    permission: "test",
    dataRef: "sha256:test",
    why: "not provided by trace",
    prev,
  };
  const canonical = canonicalize(payload);
  const hash = await sha256Hex(canonical);
  const signature = toHex(
    await signBytes(identity.privateKey, new TextEncoder().encode(canonical)),
  );
  return { ...payload, hash, signature };
}

async function makeLog() {
  const identity = await generateIdentity();
  const first = await makeEntry(identity, 0, GENESIS_PREV, "first");
  const second = await makeEntry(identity, 1, first.hash, "second");
  const log = {
    format: "rastro-log-v1",
    exportedAt: "2026-12-07T00:00:00.000Z",
    agents: [
      {
        did: identity.did,
        publicKey: identity.publicKeyHex,
        head: second.hash,
        entries: [first, second],
      },
    ],
  };
  return { identity, first, second, log };
}

describe("ledger verification", () => {
  it("accepts a valid ledger", async () => {
    const { log } = await makeLog();
    const result = await verifyLog(log);
    expect(result.ok).toBe(true);
    expect(result.firstBreak).toBeNull();
    expect(result.agents[0].entries).toBe(2);
  });

  it("rejects an altered entry and points to it", async () => {
    const { log } = await makeLog();
    log.agents[0].entries[1].why = "altered";
    const result = await verifyLog(log);
    expect(result.ok).toBe(false);
    expect(result.firstBreak.kind).toBe("entry");
    expect(result.firstBreak.index).toBe(1);
    expect(result.firstBreak.reason).toMatch(/hash/);
  });

  it("rejects a broken prev link", async () => {
    const { log } = await makeLog();
    log.agents[0].entries[1].prev = "f".repeat(64);
    const result = await verifyLog(log);
    expect(result.ok).toBe(false);
    expect(result.firstBreak.kind).toBe("entry");
    expect(result.firstBreak.index).toBe(1);
    expect(result.firstBreak.reason).toMatch(/prev/);
  });

  it("rejects a head that does not match the last entry", async () => {
    const { log } = await makeLog();
    log.agents[0].head = GENESIS_PREV;
    const result = await verifyLog(log);
    expect(result.ok).toBe(false);
    expect(result.firstBreak.kind).toBe("head");
  });

  it("rejects a public key that does not match the did", async () => {
    const { log } = await makeLog();
    const other = await generateIdentity();
    log.agents[0].publicKey = other.publicKeyHex;
    const result = await verifyLog(log);
    expect(result.ok).toBe(false);
    expect(result.firstBreak.kind).toBe("agent");
  });

  it("accepts an extension of a chain it saw before", async () => {
    const { identity, first, log } = await makeLog();
    const lastSeen = new Map([[identity.did, { head: first.hash, seq: 0 }]]);
    const result = await verifyLog(log, lastSeen);
    expect(result.ok).toBe(true);
  });

  it("detects a complete rewrite with a different valid chain", async () => {
    const { identity, first } = await makeLog();
    const lastSeen = new Map([[identity.did, { head: first.hash, seq: 0 }]]);
    const replacement = await makeEntry(identity, 0, GENESIS_PREV, "rewritten");
    const rewritten = {
      format: "rastro-log-v1",
      exportedAt: "2026-12-07T00:00:00.000Z",
      agents: [
        {
          did: identity.did,
          publicKey: identity.publicKeyHex,
          head: replacement.hash,
          entries: [replacement],
        },
      ],
    };
    const result = await verifyLog(rewritten, lastSeen);
    expect(result.ok).toBe(false);
    expect(result.firstBreak.kind).toBe("rewrite");
    // F0.7: the break points at the sequence whose head is no longer present,
    // not at seen.seq + 1.
    expect(result.firstBreak.index).toBe(0);
    expect(result.firstBreak.seq).toBe(0);
    expect(result.firstBreak.reason).toBe("la cadena actual no contiene el head visto");
  });

  it("rejects an unknown format", async () => {
    const result = await verifyLog({ format: "nope", agents: [] });
    expect(result.ok).toBe(false);
    expect(result.firstBreak.kind).toBe("format");
  });
});
