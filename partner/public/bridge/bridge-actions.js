// Actions the partner origin shares with Rastro through its bridge.
//
// The bridge runs in a hidden frame on the partner origin. It registers the
// simulated archive reads/writes and the rastro_witness receipt action. Each
// execute is wrapped by the partner's permission guard (layer 1, inbound).
import {
  createGuardFromUrls,
  createIndexedDbStore,
  receiveWitness,
} from "../rastro-core/index.js";

const RASTRO_ORIGIN = "http://localhost:5173";
const CALLERS = [RASTRO_ORIGIN];

async function buildGuard() {
  const manifest = await (await fetch("/agent-manifest.json", { cache: "no-store" })).json();
  const entry = manifest.networks[0];
  return {
    manifest,
    entry,
    guard: await createGuardFromUrls({
      manifestUrl: "/agent-manifest.json",
      policyUrl: "/rastro-policy.json",
      siteOrigin: location.origin,
      store: createIndexedDbStore(),
      network: entry.name,
      frontMan: entry.front_man,
      agentNames: [entry.front_man],
    }),
  };
}

export async function registerActions(actions) {
  const { manifest, entry, guard } = await buildGuard();
  const store = createIndexedDbStore();
  const state = { manifest, entry, guard, store };

  actions.register(wrapped(guard, lookupRecordAction()));
  actions.register(wrapped(guard, releaseRecordAction()));
  actions.register(wrapped(guard, witnessAction(state)));
}

function wrapped(guard, definition) {
  return { ...definition, execute: guard.wrapExecute(definition.execute, definition) };
}

function lookupRecordAction() {
  return {
    name: "lookup_record",
    description:
      "Read one simulated archive record. Demonstration data only; nothing real is stored. Call it to show what the partner archive can answer.",
    effect: "read",
    availability: "bridge",
    callerOrigins: CALLERS,
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", maxLength: 80 },
      },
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

function releaseRecordAction() {
  return {
    name: "release_record",
    description:
      "Simulated write that would release an archive record. Labeled simulated. The partner policy denies inbound writes, so the guard blocks it.",
    effect: "write",
    availability: "bridge",
    callerOrigins: CALLERS,
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", minLength: 1, maxLength: 80 },
      },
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

function witnessAction(state) {
  return {
    name: "rastro_witness",
    description:
      "Receive a signed rastro-receipt-v1 from Rastro, verify it, add a witness-received entry to this partner's own chain, and return the partner's signed receipt. The receipt proves a head was declared; it does not prove the interaction's content is true.",
    effect: "write",
    availability: "bridge",
    callerOrigins: CALLERS,
    timeoutMs: 30000,
    inputSchema: {
      type: "object",
      properties: {
        receipt: { type: "string", maxLength: 8192 },
      },
      required: ["receipt"],
      additionalProperties: false,
    },
    // No outputSchema: a guard denial returns {ok:false, blocked:true, rule, reason}
    // instead of the success shape {receipt}. The runtime would reject that shape.
    execute: (args, runtimeCtx) =>
      receiveWitness({
        store: state.store,
        networkName: state.entry.name,
        frontMan: state.entry.front_man,
        receiptText: args?.receipt,
        callerOrigin: runtimeCtx?.callerOrigin,
        partnerOrigin: location.origin,
      }),
  };
}
