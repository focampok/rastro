// Local site actions for the partner origin.
//
// The partner bridge shares the inbound actions with Rastro. This module gives
// the partner's own page the same simulated operations, guard-wrapped, so the
// manifest has a site action module as well as a bridge.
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

function wrapped(guard, definition) {
  return { ...definition, execute: guard.wrapExecute(definition.execute, definition) };
}

export async function registerActions(actions) {
  const guard = await buildGuard();
  actions.register(wrapped(guard, lookupAction()));
  actions.register(wrapped(guard, releaseAction()));
}

function lookupAction() {
  return {
    name: "lookup_record",
    description:
      "Read one simulated archive record on this partner page. Demonstration data only; nothing real is stored.",
    effect: "read",
    availability: "local-only",
    callerOrigins: [],
    inputSchema: {
      type: "object",
      properties: { id: { type: "string", maxLength: 80 } },
      additionalProperties: false,
    },
    execute: (args = {}) => ({
      ok: true,
      simulated: true,
      record: {
        id: args.id || "SIM-001",
        title: "Ficha simulada de archivo",
        date: "2026-01-15",
        collection: "Colección de demostración",
        note: "Registro simulado; no corresponde a ninguna persona ni documento real.",
      },
    }),
  };
}

function releaseAction() {
  return {
    name: "release_record",
    description:
      "Simulated local write that would release an archive record. It changes nothing and the policy denies it.",
    effect: "write",
    availability: "local-only",
    callerOrigins: [],
    inputSchema: {
      type: "object",
      properties: { id: { type: "string", minLength: 1, maxLength: 80 } },
      required: ["id"],
      additionalProperties: false,
    },
    execute: () => ({
      ok: true,
      simulated: true,
      message: "Simulated release accepted; nothing changed.",
    }),
  };
}
