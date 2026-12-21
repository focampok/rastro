// Site-owned actions for Rastro.
// The runtime loads this module through agent-manifest.json ("actions.module").
// Only the names in "actions.agentTools" become model tools, prefixed
// website_. Every execute is wrapped by the permission guard before it is
// registered (layer 1 of item 8).
import { createGuardFromUrls, createIndexedDbStore } from "./rastro-core/index.js";

async function buildGuard() {
  const manifest = await (await fetch("/agent-manifest.json", { cache: "no-store" })).json();
  const entry = manifest.networks[0];
  return createGuardFromUrls({
    manifestUrl: "/agent-manifest.json",
    policyUrl: "/rastro-policy.json",
    siteOrigin: location.origin,
    store: createIndexedDbStore(),
    network: entry.name,
    frontMan: entry.front_man,
    agentNames: [entry.front_man],
  });
}

function registerWrapped(actions, guard, definition) {
  actions.register({
    ...definition,
    execute: guard.wrapExecute(definition.execute, definition),
  });
}

export async function registerActions(actions) {
  const guard = await buildGuard();
  registerWrapped(actions, guard, ledgerStateAction());
  registerWrapped(actions, guard, simulateArchiveAction());
  registerWrapped(actions, guard, simulatePurgeAction());
}

function ledgerStateAction() {
  return {
    name: "get_ledger_state",
    description:
      "Read the public summary of this site's verifiable ledger: each agent's DID, entry count, latest hash and receipt counts. Call it before answering questions about what Rastro has recorded. It never returns private data, private keys or API keys.",
    effect: "read",
    availability: "local-only",
    callerOrigins: [],
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    execute: getLedgerState,
  };
}

function getLedgerState() {
  const api = typeof window !== "undefined" ? window.__rastro : null;
  if (!api || typeof api.getLedgerState !== "function") {
    return { ok: false, reason: "The ledger is still initializing. Try again in a moment." };
  }
  return api.getLedgerState();
}

function simulateArchiveAction() {
  return {
    name: "simulate_archive_request",
    description:
      "Simulated local write used by the guard demo. It changes nothing and is labelled simulated. It exists so the guard can allow a write that the policy permits.",
    effect: "write",
    availability: "local-only",
    callerOrigins: [],
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    execute: () => ({
      ok: true,
      simulated: true,
      message: "Simulated archive request accepted; nothing real was written.",
    }),
  };
}

function simulatePurgeAction() {
  return {
    name: "simulate_purge_ledger",
    description:
      "Simulated irreversible action used by the guard demo. It deletes nothing. The policy denies it, so the guard blocks it before this function runs.",
    effect: "irreversible",
    availability: "local-only",
    callerOrigins: [],
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    execute: () => ({
      ok: true,
      simulated: true,
      message: "Simulated purge: nothing was deleted.",
    }),
  };
}
