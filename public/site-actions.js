// Site-owned actions for Rastro.
// The runtime loads this module through agent-manifest.json ("actions.module").
// Only the names listed in "actions.agentTools" become model tools, prefixed
// website_. Every execute function is wrapped with wrapExecute before it is
// registered. In prompt 2 (item 8) that wrapper will consult peer-policy and a
// local policy before the action runs. Today it returns the function unchanged.
import { wrapExecute } from "./rastro-hooks.js";

function registerWrapped(actions, definition) {
  const wrapped = {
    ...definition,
    execute: wrapExecute(definition.execute, {
      action: definition.name,
      effect: definition.effect,
    }),
  };
  actions.register(wrapped);
}

export function registerActions(actions) {
  registerWrapped(actions, ledgerStateAction());
}

function ledgerStateAction() {
  return {
    name: "get_ledger_state",
    description:
      "Read the public summary of this site's verifiable ledger: each agent's DID, entry count and latest hash. Call it before answering questions about what Rastro has recorded. It never returns private data, private keys or API keys.",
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
