// Export, live tamper demo and the full-rewrite witness demo.
//
// Export is additive: rastro-log-v1 plus a witness object with issued and held
// rastro-receipt-v1 documents. It never contains private keys, BYOK keys or raw
// model data. A full rewrite re-signs the attacker's own chain with the real
// (non-extractable) key and drops that origin's local receipts; the receipt the
// counterparty holds is what exposes the rewrite.

import { canonicalize } from "./canonical.js";
import { GENESIS_PREV, payloadOf, sha256Hex } from "./chain.js";
import { signBytes, toHex } from "./id.js";
import { receiptId } from "./receipts.js";

/**
 * Build the export object.
 *
 * @param {object} store Store interface.
 * @returns {Promise<object>} A rastro-log-v1 document with a witness object.
 */
export async function exportLedger(store) {
  const agents = await store.getAllAgents();
  const output = {
    format: "rastro-log-v1",
    exportedAt: new Date().toISOString(),
    agents: [],
  };
  let hasRemoteCall = false;
  for (const agent of agents) {
    const entries = await store.getEntries(agent.did);
    const head = entries.length ? entries[entries.length - 1].hash : GENESIS_PREV;
    if (String(agent.agent || "").startsWith("website_") && !entries.length) continue;
    if (entries.some((entry) => String(entry.what).startsWith("remote call"))) hasRemoteCall = true;
    output.agents.push({
      did: agent.did,
      publicKey: agent.publicKeyHex,
      head,
      entries,
    });
  }
  const records = await store.listWitness();
  const issued = records.filter((record) => record.kind === "issued").map((record) => record.receipt);
  const held = records.filter((record) => record.kind === "held").map((record) => record.receipt);
  output.witness = {
    format: "rastro-receipt-v1",
    issued,
    held,
    ...(hasRemoteCall && !issued.length && !held.length ? { none: true } : {}),
  };
  return output;
}

/**
 * Demo only: re-signs a rewritten chain to demonstrate cross-origin detection.
 * Integrations should use exportLedger() and must not expose this operation.
 *
 * Download the current export in the browser.
 *
 * @param {object} store Store interface.
 * @returns {Promise<object>} The exported document.
 */
export async function downloadLedger(store) {
  const document_ = await exportLedger(store);
  const text = JSON.stringify(document_, null, 2);
  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\..+/, "");
  const link = globalThis.document.createElement("a");
  link.href = url;
  link.download = `rastro-bitacora-${stamp}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return document_;
}

/**
 * Public summary used by the website action and by the ledger panel.
 *
 * @param {object} store Store interface.
 * @returns {Promise<object>} Agents, entry counts, heads and witness counts.
 */
export async function getLedgerState(store) {
  const agents = await store.getAllAgents();
  const summary = [];
  for (const agent of agents) {
    summary.push({
      agent: agent.agent,
      did: agent.did,
      entries: await store.countEntries(agent.did),
      head: agent.head,
    });
  }
  const witness = await store.listWitness();
  return {
    ok: true,
    format: "rastro-log-v1",
    agents: summary,
    totalEntries: summary.reduce((total, agent) => total + agent.entries, 0),
    witness: {
      issued: witness.filter((record) => record.kind === "issued").length,
      held: witness.filter((record) => record.kind === "held").length,
    },
  };
}

/**
 * Demo only: alter one stored entry without recomputing its hash or signature.
 *
 * @param {object} store Store interface.
 * @returns {Promise<object|null>} Details of the alteration, or null when empty.
 */
export async function tamperLedger(store) {
  const backup = await store.getMeta("tamper-backup");
  if (backup) return { alreadyTampered: true, did: backup.did, seq: backup.seq };

  const agents = await store.getAllAgents();
  for (const agent of agents) {
    const entries = await store.getEntries(agent.did);
    if (!entries.length) continue;
    const target = entries[0];
    await store.setMeta("tamper-backup", { did: agent.did, seq: target.seq, entry: target });
    const altered = { ...target, why: `[simulación] ${target.why}` };
    await store.putEntry(altered);
    return { altered: true, did: agent.did, agent: agent.agent, seq: target.seq };
  }
  return null;
}

/**
 * Demo only: restore the entry altered by tamperLedger().
 *
 * @param {object} store Store interface.
 * @returns {Promise<boolean>} True when an entry was restored.
 */
export async function restoreLedger(store) {
  const backup = await store.getMeta("tamper-backup");
  if (!backup) return false;
  await store.putEntry(backup.entry);
  await store.deleteMeta("tamper-backup");
  return true;
}

/**
 * Whether the tamper demo left an altered entry.
 *
 * @param {object} store Store interface.
 * @returns {Promise<object|null>} Backup metadata.
 */
export function tamperInfo(store) {
  return store.getMeta("tamper-backup");
}

/**
 * Demo only: rewrite one origin's whole chain, recomputing hashes and signing
 * every entry with the real non-extractable key. The origin's local receipts are
 * dropped in the same operation, because the attacker controls that storage.
 * The counterparty's copy of its receipt is untouched.
 *
 * @param {object} store Store interface.
 * @returns {Promise<object>} Result.
 */
export async function rewriteLedger(store) {
  if (await store.getMeta("tamper-backup")) return { needsRestore: true };
  if (await store.getMeta("rewrite-backup")) return { alreadyRewritten: true };

  const agents = await store.getAllAgents();
  let chosen = null;
  let chosenEntries = [];
  for (const agent of agents) {
    const entries = await store.getEntries(agent.did);
    if (entries.length > chosenEntries.length) {
      chosen = agent;
      chosenEntries = entries;
    }
  }
  if (!chosen || !chosenEntries.length) return { empty: true };

  const witness = await store.listWitness();
  await store.setMeta("rewrite-backup", {
    agentId: chosen.id,
    did: chosen.did,
    entries: chosenEntries,
    witness,
  });

  let previous = GENESIS_PREV;
  for (let index = 0; index < chosenEntries.length; index += 1) {
    const payload = payloadOf(chosenEntries[index]);
    if (index === 0) payload.why = `[simulación] ${payload.why}`;
    payload.prev = previous;
    const canonical = canonicalize(payload);
    const hash = await sha256Hex(canonical);
    const signature = toHex(
      await signBytes(chosen.privateKey, new TextEncoder().encode(canonical)),
    );
    const entry = { ...payload, hash, signature };
    await store.putEntry(entry);
    previous = hash;
  }
  chosen.seq = chosenEntries.length;
  chosen.head = previous;
  await store.putAgent(chosen);
  await store.clearWitness();

  return {
    rewritten: true,
    did: chosen.did,
    agent: chosen.agent,
    entries: chosenEntries.length,
    head: previous,
  };
}

/**
 * Restore the chain and receipts replaced by rewriteLedger().
 *
 * @param {object} store Store interface.
 * @returns {Promise<boolean>} True when restored.
 */
export async function restoreRewrite(store) {
  const backup = await store.getMeta("rewrite-backup");
  if (!backup) return false;
  for (const entry of backup.entries) await store.putEntry(entry);
  await store.clearWitness();
  for (const record of backup.witness || []) {
    await store.putWitness(record.kind, record.id, record.receipt);
  }
  const agent = await store.getAgent(backup.agentId);
  if (agent) {
    const last = backup.entries[backup.entries.length - 1];
    agent.seq = backup.entries.length;
    agent.head = last ? last.hash : GENESIS_PREV;
    await store.putAgent(agent);
  }
  await store.deleteMeta("rewrite-backup");
  return true;
}

/**
 * Whether the rewrite demo left a rewritten chain.
 *
 * @param {object} store Store interface.
 * @returns {Promise<object|null>} Backup metadata.
 */
export function rewriteInfo(store) {
  return store.getMeta("rewrite-backup");
}

/**
 * Store one receipt locally (issued or held).
 *
 * @param {object} store Store interface.
 * @param {"issued"|"held"} kind Receipt kind.
 * @param {object} receipt Receipt.
 * @returns {Promise<string>} Receipt id.
 */
export async function storeReceipt(store, kind, receipt) {
  const id = await receiptId(receipt);
  await store.putWitness(kind, id, receipt);
  return id;
}

/**
 * Witness exchange state for one interaction hash.
 *
 * @param {object} store Store interface.
 * @param {string} hash Interaction hash.
 * @returns {Promise<string|null>} pending | exchanged | unavailable | failed.
 */
export function getWitnessState(store, hash) {
  return store.getMeta(`witness-state:${hash}`);
}

/**
 * Persist a witness exchange state.
 *
 * @param {object} store Store interface.
 * @param {string} hash Interaction hash.
 * @param {"pending"|"exchanged"|"unavailable"|"failed"} state State.
 * @returns {Promise<void>}
 */
export function setWitnessState(store, hash, state) {
  return store.setMeta(`witness-state:${hash}`, state);
}
