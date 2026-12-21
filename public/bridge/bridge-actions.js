// Actions that Rastro shares with the partner origin through its action bridge.
//
// The local read (get_ledger_state) stays on the page: it reads the visitor's
// own ledger and must not be exposed. This bridge publishes rastro_witness so
// the partner can send a signed receipt the other way (B→A). The same
// receiveWitness implementation serves both directions.
import {
  createGuardFromUrls,
  createIndexedDbStore,
  receiveWitness,
} from "../rastro-core/index.js";

const PARTNER_ORIGIN = "http://localhost:5174";

async function buildGuard() {
  const manifest = await (await fetch("/agent-manifest.json", { cache: "no-store" })).json();
  const entry = manifest.networks[0];
  return {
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
  const { entry, guard } = await buildGuard();
  const definition = witnessAction(entry, createIndexedDbStore());
  actions.register({
    ...definition,
    execute: guard.wrapExecute(definition.execute, definition),
  });
}

function witnessAction(entry, store) {
  const definition = {
    name: "rastro_witness",
    description:
      "Receive a signed rastro-receipt-v1 from the partner, verify it, add a witness-received entry to this origin's chain, and return Rastro's signed receipt. The receipt proves a head was declared; it does not prove the interaction's content is true.",
    effect: "write",
    availability: "bridge",
    callerOrigins: [PARTNER_ORIGIN],
    timeoutMs: 30000,
    inputSchema: {
      type: "object",
      properties: {
        receipt: { type: "string", maxLength: 8192 },
      },
      required: ["receipt"],
      additionalProperties: false,
    },
    execute: (args, runtimeCtx) =>
      receiveWitness({
        store,
        networkName: entry.name,
        frontMan: entry.front_man,
        receiptText: args?.receipt,
        callerOrigin: runtimeCtx?.callerOrigin,
        partnerOrigin: location.origin,
      }),
  };
  return definition;
}
