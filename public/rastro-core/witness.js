// The receiving half of the witness protocol.
//
// Both the partner bridge and the Vitest handshake use this function, so the
// protocol has one implementation. The caller's origin is checked, the receipt
// is verified (signature, clock), the exchange is idempotent per interaction
// hash, and the partner appends a witness-received entry to its own chain before
// signing R_B.

import { createReceipt, receiptId, verifyReceipt } from "./receipts.js";
import { appendDomainEntry, ensureAgentIdentity } from "./logger.js";

const MAX_RECEIPT_BYTES = 8192;

/**
 * Receive R_A and return the partner's signed R_B.
 *
 * @param {{store: object, networkName: string, frontMan: string, receiptText: string, callerOrigin: string, partnerOrigin: string, now?: Date}} options
 * @returns {Promise<object>} `{receipt}` on success or `{ok:false, blocked:true, rule, reason}`.
 */
export async function receiveWitness({
  store,
  networkName,
  frontMan,
  receiptText,
  callerOrigin,
  partnerOrigin,
  now = new Date(),
}) {
  const text = String(receiptText || "");
  if (text.length > MAX_RECEIPT_BYTES) {
    return { ok: false, blocked: true, rule: "receipt-size", reason: "receipt exceeds 8192 bytes" };
  }
  let receiptA;
  try {
    receiptA = JSON.parse(text);
  } catch {
    return { ok: false, blocked: true, rule: "receipt-format", reason: "receipt is not valid JSON" };
  }
  const verified = await verifyReceipt(receiptA, { enforceTime: true, now: now.getTime() });
  if (!verified.ok) {
    return { ok: false, blocked: true, rule: "receipt-invalid", reason: verified.error };
  }
  if (callerOrigin !== receiptA.issuer.origin) {
    return {
      ok: false,
      blocked: true,
      rule: "caller-mismatch",
      reason: "callerOrigin does not match receipt issuer.origin",
    };
  }
  if (receiptA.counterparty.origin !== partnerOrigin) {
    return {
      ok: false,
      blocked: true,
      rule: "counterparty-mismatch",
      reason: "the receipt is addressed to another origin",
    };
  }

  const exchangeKey = `witness-exchange:${receiptA.interaction.hash}`;
  const existing = await store.getMeta(exchangeKey);
  if (existing) return { receipt: JSON.stringify(existing) };
  if (await store.getMeta(`nonce:${receiptA.nonce}`)) {
    return { ok: false, blocked: true, rule: "replay", reason: "receipt nonce already seen" };
  }

  const record = await ensureAgentIdentity(store, networkName, frontMan);
  await appendDomainEntry({
    store,
    networkName,
    agentName: frontMan,
    fields: {
      what: `witness received from ${receiptA.issuer.origin}`,
      permission: `kind=witness; direction=inbound; issuer=${receiptA.issuer.did}; witness=${receiptA.issuer.agent}`,
      why: "signed receipt exchange",
      dataRef: `sha256:${verified.id}`,
      timestamp: now.toISOString(),
    },
  });

  const last = await store.getLastEntry(record.did);
  const receiptB = await createReceipt({
    issuer: { did: record.did, agent: frontMan, origin: partnerOrigin },
    counterparty: { origin: receiptA.issuer.origin, did: receiptA.issuer.did },
    interaction: { ...receiptA.interaction, direction: "inbound" },
    head: { seq: last.seq, hash: last.hash },
    seenHead: {
      did: receiptA.issuer.did,
      seq: receiptA.head.seq,
      hash: receiptA.head.hash,
    },
    nonce: globalThis.crypto.randomUUID(),
    issuedAt: now.toISOString(),
    privateKey: record.privateKey,
  });
  const idB = await receiptId(receiptB);
  await store.putWitness("held", verified.id, receiptA);
  await store.putWitness("issued", idB, receiptB);
  await store.setMeta(exchangeKey, receiptB);
  await store.setMeta(`nonce:${receiptA.nonce}`, true);
  return { receipt: JSON.stringify(receiptB) };
}
