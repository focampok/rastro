// Export the ledger as one self-contained JSON file.
//
// The export contains entries, public keys and head hashes. It never contains
// private keys, BYOK keys or raw model data. This module also implements the
// live tamper demo (which alters a stored entry) and its restore.

import { GENESIS_PREV } from "./chain.js";
import * as store from "./store.js";

/**
 * Build the export object.
 *
 * @returns {Promise<object>} A rastro-log-v1 document.
 */
export async function exportLedger() {
  const agents = await store.getAllAgents();
  const output = {
    format: "rastro-log-v1",
    exportedAt: new Date().toISOString(),
    agents: [],
  };
  for (const agent of agents) {
    const entries = await store.getEntries(agent.did);
    const head = entries.length ? entries[entries.length - 1].hash : GENESIS_PREV;
    output.agents.push({
      did: agent.did,
      publicKey: agent.publicKeyHex,
      head,
      entries,
    });
  }
  return output;
}

/**
 * Download the current export in the browser.
 *
 * @returns {Promise<object>} The exported document.
 */
export async function downloadLedger() {
  const document_ = await exportLedger();
  const text = JSON.stringify(document_, null, 2);
  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\..+/, "");
  const link = document.createElement("a");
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
 * @returns {Promise<object>} Agents with entry counts and heads.
 */
export async function getLedgerState() {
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
  return {
    ok: true,
    format: "rastro-log-v1",
    agents: summary,
    totalEntries: summary.reduce((total, agent) => total + agent.entries, 0),
  };
}

/**
 * Demo only: alter one stored entry without recomputing its hash or signature.
 * The verifier must then report the entry as broken.
 *
 * @returns {Promise<object|null>} Details of the alteration, or null when the ledger is empty.
 */
export async function tamperLedger() {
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
 * @returns {Promise<boolean>} True when an entry was restored.
 */
export async function restoreLedger() {
  const backup = await store.getMeta("tamper-backup");
  if (!backup) return false;
  await store.putEntry(backup.entry);
  await store.deleteMeta("tamper-backup");
  return true;
}

/**
 * Whether the tamper demo left an altered entry.
 *
 * @returns {Promise<object|null>} Backup metadata.
 */
export function tamperInfo() {
  return store.getMeta("tamper-backup");
}
