import { describe, expect, it } from "vitest";
import {
  appendDomainEntry,
  createMemoryStore,
  createReceipt,
  didFromPublicKey,
  ensureAgentIdentity,
  exportLedger,
  fromHex,
  privateKeyFromSeed,
  receiveWitness,
  receiptId,
  rewriteLedger,
  sha256Hex,
  verifyDocuments,
  verifyReceipt,
} from "../public/rastro-core/index.js";
import { generateEvidenceReport } from "../src/ui/evidence-report.js";
import { verificationLevel } from "../src/ui/verification-level.js";

const RFC8032_SEED = "9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60";
const RFC8032_PUBLIC = "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a";
const ORIGIN_A = "http://localhost:5173";
const ORIGIN_B = "http://localhost:5174";
const NETWORK_A = "rastro";
const NETWORK_B = "partner_archive";

// Pinned with the RFC 8032 test-1 seed and a fixed payload.
const KNOWN_RECEIPT = {
  format: "rastro-receipt-v1",
  issuer: {
    did: "did:key:z6MktwupdmLXVVqTzCw4i46r4uGyosGXRnR3XjN4Zq7oMMsw",
    agent: "rastro_desk",
    origin: ORIGIN_A,
  },
  counterparty: { origin: ORIGIN_B },
  interaction: {
    hash: "11".repeat(32),
    at: "2026-12-07T00:00:00.000Z",
    network: "partner_archive",
    direction: "outbound",
  },
  head: { seq: 0, hash: "22".repeat(32) },
  nonce: "fixed-nonce-0001",
  issuedAt: "2026-12-07T00:00:00.000Z",
  signature:
    "f00f68a7c5b2f877a3285294537b8935b73622b26e3ddbadc20c45f99a543c9d40f4a74eb1b78fd6877408e185238f72c1c9de52e75edbe0c1919f16d3b3380a",
};
const KNOWN_ID = "00bd21a9d626d3ea4374f7f629eb2ce576b7a7874de0860e22a2c98f180787dd";

async function append(store, networkName, agentName, what) {
  return appendDomainEntry({
    store,
    networkName,
    agentName,
    fields: {
      what,
      permission: "kind=test",
      why: "test",
      dataRef: "sha256:00",
    },
  });
}

async function setupHandshake(now = new Date("2026-12-07T12:00:00.000Z")) {
  const storeA = createMemoryStore();
  const storeB = createMemoryStore();
  const recordA = await ensureAgentIdentity(storeA, NETWORK_A, "rastro_desk");
  const recordB = await ensureAgentIdentity(storeB, NETWORK_B, "partner_desk");
  await append(storeA, NETWORK_A, "rastro_desk", "agent rastro_desk start");
  await append(storeA, NETWORK_A, "rastro_desk", "remote call end localhost:5174");
  await append(storeB, NETWORK_B, "partner_desk", "agent partner_desk start");

  const head = await storeA.getLastEntry(recordA.did);
  const interaction = {
    hash: await sha256Hex("interaction-A-B"),
    at: now.toISOString(),
    network: NETWORK_B,
    direction: "outbound",
  };
  const receiptA = await createReceipt({
    issuer: { did: recordA.did, agent: "rastro_desk", origin: ORIGIN_A },
    counterparty: { origin: ORIGIN_B },
    interaction,
    head: { seq: head.seq, hash: head.hash },
    nonce: "handshake-nonce-0001",
    issuedAt: now.toISOString(),
    privateKey: recordA.privateKey,
  });

  const response = await receiveWitness({
    store: storeB,
    networkName: NETWORK_B,
    frontMan: "partner_desk",
    receiptText: JSON.stringify(receiptA),
    callerOrigin: ORIGIN_A,
    partnerOrigin: ORIGIN_B,
    now,
  });
  const receiptB = JSON.parse(response.receipt);
  const idA = await receiptId(receiptA);
  const idB = await receiptId(receiptB);
  await storeA.putWitness("issued", idA, receiptA);
  await storeA.putWitness("held", idB, receiptB);

  return { storeA, storeB, recordA, recordB, receiptA, receiptB, idA, idB, interaction, now };
}

describe("rastro-receipt-v1", () => {
  it("matches the pinned known-answer receipt", async () => {
    const key = await privateKeyFromSeed(RFC8032_SEED);
    const receipt = await createReceipt({
      issuer: KNOWN_RECEIPT.issuer,
      counterparty: KNOWN_RECEIPT.counterparty,
      interaction: KNOWN_RECEIPT.interaction,
      head: KNOWN_RECEIPT.head,
      nonce: KNOWN_RECEIPT.nonce,
      issuedAt: KNOWN_RECEIPT.issuedAt,
      privateKey: key,
    });
    expect(receipt).toEqual(KNOWN_RECEIPT);
    expect(await receiptId(receipt)).toBe(KNOWN_ID);
    const verified = await verifyReceipt(receipt);
    expect(verified.ok).toBe(true);
    expect(verified.id).toBe(KNOWN_ID);
    expect(didFromPublicKey(fromHex(RFC8032_PUBLIC))).toBe(receipt.issuer.did);
  });

  it("rejects each altered field and a forged issuer", async () => {
    const mutations = [
      (receipt) => { receipt.issuer.agent = "someone_else"; },
      (receipt) => { receipt.counterparty.origin = "http://evil.example"; },
      (receipt) => { receipt.interaction.hash = "33".repeat(32); },
      (receipt) => { receipt.interaction.at = "2026-12-08T00:00:00.000Z"; },
      (receipt) => { receipt.head.seq = 1; },
      (receipt) => { receipt.head.hash = "44".repeat(32); },
      (receipt) => { receipt.nonce = "other-nonce"; },
      (receipt) => { receipt.issuedAt = "2026-12-08T00:00:00.000Z"; },
      (receipt) => { receipt.issuer.did = didFromPublicKey(fromHex("55".repeat(32))); },
    ];
    for (const mutate of mutations) {
      const receipt = structuredClone(KNOWN_RECEIPT);
      mutate(receipt);
      expect((await verifyReceipt(receipt)).ok, mutate.toString()).toBe(false);
    }
  });

  it("rejects an out-of-window receipt at the bridge", async () => {
    const now = new Date("2026-12-07T12:00:00.000Z");
    const store = createMemoryStore();
    const record = await ensureAgentIdentity(store, NETWORK_A, "rastro_desk");
    await append(store, NETWORK_A, "rastro_desk", "seed");
    const head = await store.getLastEntry(record.did);
    const receipt = await createReceipt({
      issuer: { did: record.did, agent: "rastro_desk", origin: ORIGIN_A },
      counterparty: { origin: ORIGIN_B },
      interaction: {
        hash: await sha256Hex("old"),
        at: "2026-12-07T11:00:00.000Z",
        network: NETWORK_B,
        direction: "outbound",
      },
      head: { seq: head.seq, hash: head.hash },
      nonce: "old-nonce-0001",
      issuedAt: "2026-12-07T11:00:00.000Z",
      privateKey: record.privateKey,
    });
    const receiver = createMemoryStore();
    const result = await receiveWitness({
      store: receiver,
      networkName: NETWORK_B,
      frontMan: "partner_desk",
      receiptText: JSON.stringify(receipt),
      callerOrigin: ORIGIN_A,
      partnerOrigin: ORIGIN_B,
      now,
    });
    expect(result.blocked).toBe(true);
    expect(result.rule).toBe("receipt-invalid");
  });

  it("rejects an oversized receipt and a caller mismatch", async () => {
    const receiver = createMemoryStore();
    const window = new Date("2026-12-07T12:00:00.000Z");
    const oversized = await receiveWitness({
      store: receiver,
      networkName: NETWORK_B,
      frontMan: "partner_desk",
      receiptText: "x".repeat(9000),
      callerOrigin: ORIGIN_A,
      partnerOrigin: ORIGIN_B,
      now: window,
    });
    expect(oversized.blocked).toBe(true);
    expect(oversized.rule).toBe("receipt-size");

    const { receiptA } = await setupHandshake(window);
    const mismatch = await receiveWitness({
      store: createMemoryStore(),
      networkName: NETWORK_B,
      frontMan: "partner_desk",
      receiptText: JSON.stringify(receiptA),
      callerOrigin: ORIGIN_B,
      partnerOrigin: ORIGIN_B,
      now: window,
    });
    expect(mismatch.blocked).toBe(true);
    expect(mismatch.rule).toBe("caller-mismatch");
  });
});

describe("witness handshake", () => {
  it("also completes B→A, with A holding B's receipt", async () => {
    const now = new Date("2026-12-07T12:10:00.000Z");
    const storeA = createMemoryStore();
    const storeB = createMemoryStore();
    const recordB = await ensureAgentIdentity(storeB, NETWORK_B, "partner_desk");
    await append(storeB, NETWORK_B, "partner_desk", "remote call end localhost:5173");
    const head = await storeB.getLastEntry(recordB.did);
    const receiptB = await createReceipt({
      issuer: { did: recordB.did, agent: "partner_desk", origin: ORIGIN_B },
      counterparty: { origin: ORIGIN_A },
      interaction: {
        hash: await sha256Hex("interaction-B-A"),
        at: now.toISOString(),
        network: NETWORK_A,
        direction: "outbound",
      },
      head: { seq: head.seq, hash: head.hash },
      nonce: "handshake-nonce-ba",
      issuedAt: now.toISOString(),
      privateKey: recordB.privateKey,
    });
    const response = await receiveWitness({
      store: storeA,
      networkName: NETWORK_A,
      frontMan: "rastro_desk",
      receiptText: JSON.stringify(receiptB),
      callerOrigin: ORIGIN_B,
      partnerOrigin: ORIGIN_A,
      now,
    });
    expect(response.receipt).toBeTruthy();
    const receiptA = JSON.parse(response.receipt);
    expect(receiptA.issuer.origin).toBe(ORIGIN_A);
    expect(receiptA.seenHead.did).toBe(recordB.did);
    expect(receiptA.seenHead.hash).toBe(head.hash);
    const held = await storeA.listWitness();
    expect(held.some((record) => record.kind === "held")).toBe(true);
    expect(held.some((record) => record.kind === "issued")).toBe(true);
  });

  it("completes A↔B, anchors both sides and verifies together", async () => {
    const { storeA, storeB, receiptA, receiptB, idA, idB } = await setupHandshake();
    const verifiedB = await verifyReceipt(receiptB);
    expect(verifiedB.ok).toBe(true);
    expect(receiptB.seenHead.did).toBe(receiptA.issuer.did);
    expect(receiptB.seenHead.seq).toBe(receiptA.head.seq);
    expect(receiptB.seenHead.hash).toBe(receiptA.head.hash);
    expect(receiptB.interaction.hash).toBe(receiptA.interaction.hash);

    const witnessB = await storeB.listWitness();
    expect(witnessB.some((record) => record.kind === "held" && record.id === idA)).toBe(true);
    expect(witnessB.some((record) => record.kind === "issued" && record.id === idB)).toBe(true);

    const logA = await exportLedger(storeA);
    const logB = await exportLedger(storeB);
    expect(logA.witness.issued).toHaveLength(1);
    expect(logA.witness.held).toHaveLength(1);
    expect(logB.witness.issued).toHaveLength(1);
    expect(logB.witness.held).toHaveLength(1);

    const combined = await verifyDocuments([logA, logB]);
    expect(combined.ok).toBe(true);
    expect(combined.receipts.filter((entry) => entry.ok).length).toBeGreaterThan(0);
    expect(combined.coverage.some((item) => item.protectedTo >= 0)).toBe(true);
  });

  it("is idempotent for the same interaction and rejects a replayed nonce", async () => {
    const now = new Date("2026-12-07T12:00:00.000Z");
    const { storeB, recordA, receiptA } = await setupHandshake(now);
    const again = await receiveWitness({
      store: storeB,
      networkName: NETWORK_B,
      frontMan: "partner_desk",
      receiptText: JSON.stringify(receiptA),
      callerOrigin: ORIGIN_A,
      partnerOrigin: ORIGIN_B,
      now,
    });
    expect(again.receipt).toBeTruthy();
    const retried = await receiveWitness({
      store: storeB,
      networkName: NETWORK_B,
      frontMan: "partner_desk",
      receiptText: JSON.stringify(receiptA),
      callerOrigin: ORIGIN_A,
      partnerOrigin: ORIGIN_B,
      now,
    });
    expect(retried.receipt).toBe(again.receipt);

    // A different interaction, validly signed, reusing the first nonce.
    const replayReceipt = await createReceipt({
      issuer: receiptA.issuer,
      counterparty: receiptA.counterparty,
      interaction: { ...receiptA.interaction, hash: "66".repeat(32) },
      head: receiptA.head,
      nonce: receiptA.nonce,
      issuedAt: now.toISOString(),
      privateKey: recordA.privateKey,
    });
    const replay = await receiveWitness({
      store: storeB,
      networkName: NETWORK_B,
      frontMan: "partner_desk",
      receiptText: JSON.stringify(replayReceipt),
      callerOrigin: ORIGIN_A,
      partnerOrigin: ORIGIN_B,
      now,
    });
    expect(replay.blocked).toBe(true);
    expect(replay.rule).toBe("replay");
  });
});

describe("verifier with witness receipts", () => {
  it("uses independent cross-origin coverage for the level and evidence report", async () => {
    const { storeA, storeB, recordA, receiptB } = await setupHandshake();
    const clerk = await ensureAgentIdentity(storeA, NETWORK_A, "rastro_clerk");
    await append(storeA, NETWORK_A, "rastro_clerk", "agent rastro_clerk start");
    const logA = await exportLedger(storeA);
    const clerkIndex = logA.agents.findIndex((agent) => agent.did === clerk.did);
    logA.agents.unshift(logA.agents.splice(clerkIndex, 1)[0]);
    const logB = await exportLedger(storeB);

    const onlyA = await verifyDocuments([logA]);
    expect(onlyA.coverage[0].did).toBe(clerk.did);
    expect(verificationLevel(onlyA).level).toBe("bounded");
    expect(generateEvidenceReport({ ledger: logA, verification: onlyA, language: "en" }).json.verification.level)
      .toBe("Internally valid (no cross-origin witness)");
    const anchored = await verifyDocuments([logA], { anchors: [receiptB] });
    expect(verificationLevel(anchored).level).toBe("strong");

    const combined = await verifyDocuments([logA, logB]);
    const strength = verificationLevel(combined);
    expect(combined.coverage[0].did).toBe(clerk.did);
    expect(strength.level).toBe("strong");
    expect(strength.crossWitnesses.get(recordA.did)).toBeGreaterThanOrEqual(0);
    expect(strength.coverage.find((item) => item.did === clerk.did).crossOriginTo).toBe(-1);
    expect(generateEvidenceReport({ ledger: logA, verification: combined, language: "en" }).json.verification.level)
      .toBe("Verified with cross-origin witness");
  });

  it("detects a fully re-signed rewrite through the counterparty receipt", async () => {
    const { storeA, storeB, receiptB } = await setupHandshake();
    const logB = await exportLedger(storeB);

    await rewriteLedger(storeA);
    const rewrittenA = await exportLedger(storeA);
    expect(rewrittenA.witness.none).toBe(true);

    // A alone is internally valid: it dropped its own receipts.
    const alone = await verifyDocuments([rewrittenA]);
    expect(alone.ok).toBe(true);
    expect(verificationLevel(alone).level).toBe("bounded");

    // With B's export, the receipt B holds exposes the rewrite.
    const combined = await verifyDocuments([rewrittenA, logB]);
    expect(combined.ok).toBe(false);
    expect(verificationLevel(combined).level).toBe("invalid");
    expect(combined.firstBreak.kind).toBe("witness");
    const coverageA = combined.coverage.find((item) => item.did === rewrittenA.agents[0].did);
    expect(coverageA.protectedTo).toBe(-1);
    expect(combined.firstBreak.receiptId).toBeTruthy();
    expect(combined.firstBreak.witnessOrigin).toBe(ORIGIN_B);

    // A persisted anchor is enough without B's full export.
    const anchor = await verifyDocuments([rewrittenA], { anchors: [receiptB] });
    expect(anchor.ok).toBe(false);
    expect(anchor.firstBreak.kind).toBe("witness");
  });

  it("rejects a truncated chain and a forged receipt", async () => {
    const { storeA, receiptB } = await setupHandshake();
    const logA = await exportLedger(storeA);
    const truncated = structuredClone(logA);
    truncated.agents[0].entries.pop();
    // The declared head still names the removed entry: the chain is shorter.
    expect((await verifyDocuments([truncated])).ok).toBe(false);

    const forged = structuredClone(receiptB);
    forged.issuer.did = logA.agents[0].did;
    const result = await verifyDocuments([logA, forged]);
    expect(result.ok).toBe(false);
    expect(result.firstBreak.kind).toBe("receipt");
    expect((await verifyReceipt(forged)).ok).toBe(false);
  });
});
