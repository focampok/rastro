// The automatic registrar.
//
// It subscribes to the runtime's TraceBus after boot() and turns selected trace
// events into signed, hash-linked ledger entries. The model does not have to
// call a tool: every observed decision is recorded.
//
// One identity and one chain per agent in the site's network. The private key
// stays in IndexedDB. By default, no raw content (prompts, tool results, BYOK
// keys) is stored: each entry keeps a hash of the redacted event as dataRef.

import { canonicalize } from "./canonical.js";
import { createPayload, GENESIS_PREV, sha256Hex } from "./chain.js";
import { generateIdentity, signBytes, supportsEd25519, toHex } from "./id.js";
import { onPeerInteraction } from "./hooks.js";
import * as store from "./store.js";

const SPAN_KINDS = new Set(["agent", "model_call", "tool", "remote_fetch", "rest_call"]);
const NOTE_KINDS = new Set([
  "consent",
  "action_receipts",
  "composition_limit",
  "composition_skip",
  "presentation_proposal",
  "link",
  "router_correction",
]);
const SENSITIVE_KEY = /^(authorization|password|passwd|secret|token|api_?key|key|private_?key|credential|bearer)$/i;

function shouldLog(event) {
  if (!event || typeof event !== "object") return false;
  if (event.phase === "start" || event.phase === "end" || event.phase === "fail") {
    return SPAN_KINDS.has(event.kind);
  }
  if (event.phase === "note") return NOTE_KINDS.has(event.kind);
  return false;
}

function redact(value, depth = 0, seen = new WeakSet()) {
  if (value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (depth > 8) return "[depth]";
  if (Array.isArray(value)) {
    return value.slice(0, 200).map((item) => redact(item, depth + 1, seen));
  }
  if (typeof value === "object") {
    if (seen.has(value)) return "[cyclic]";
    seen.add(value);
    const out = {};
    for (const [key, item] of Object.entries(value)) {
      if (SENSITIVE_KEY.test(key)) continue;
      if (typeof item === "function" || typeof item === "undefined") continue;
      out[key] = redact(item, depth + 1, seen);
    }
    return out;
  }
  return String(value);
}

function originOf(value) {
  if (typeof value !== "string") return "";
  const text = value.trim();
  if (!text) return "";
  // Trace events carry hosts such as "localhost:5173" as well as full URLs.
  if (!/^https?:\/\//i.test(text)) return text.slice(0, 200);
  try {
    const parsed = new URL(text);
    return parsed.pathname && parsed.pathname !== "/"
      ? `${parsed.origin}${parsed.pathname}`
      : parsed.origin;
  } catch {
    return text.slice(0, 200);
  }
}

function describe(event) {
  const phase = event.phase || "";
  switch (event.kind) {
    case "agent":
      return `agent ${event.agent || "?"} ${phase}`;
    case "model_call":
      return `model call ${phase}${event.mock ? " (mock)" : ""}`;
    case "tool":
      return `tool ${event.tool || "?"} ${phase}`;
    case "remote_fetch":
      return `remote fetch ${phase} ${originOf(event.url || event.peerOrigin || "")}`.trim();
    case "rest_call":
      return `REST call ${phase}`;
    case "consent":
      return `consent ${event.decision || "?"} ${event.peerOrigin || ""}`.trim();
    case "action_receipts": {
      const count = Array.isArray(event.receipts) ? event.receipts.length : 0;
      return `action receipts (${count})`;
    }
    case "composition_limit":
      return `composition limit (${event.reason || "no reason"})`;
    case "composition_skip":
      return `composition skip (${event.reason || "no reason"})`;
    case "presentation_proposal": {
      const count = event.presentation?.components?.length || 0;
      return `presentation proposal (${count} components)`;
    }
    case "link":
      return `link ${event.reference || "?"} -> ${originOf(event.target || "")}`;
    case "router_correction":
      return "router correction";
    default:
      return `${event.kind || "event"} ${phase}`.trim();
  }
}

function permissionOf(event) {
  const parts = [];
  if (event.origin) parts.push(`origin=${originOf(event.origin)}`);
  if (event.peerOrigin) parts.push(`peer=${originOf(event.peerOrigin)}`);
  if (event.kind) parts.push(`kind=${event.kind}`);
  if (event.effect) parts.push(`effect=${event.effect}`);
  if (event.toolKind) parts.push(`toolKind=${event.toolKind}`);
  if (event.decision) parts.push(`decision=${event.decision}`);
  return parts.join("; ") || "unspecified";
}

function whyOf(event) {
  if (typeof event.reason === "string" && event.reason.trim()) {
    return event.reason.trim().slice(0, 300);
  }
  return "not provided by trace";
}

export class LedgerLogger {
  constructor({ networkName, frontMan, agentNames, onAppend, onStatus }) {
    this.networkName = networkName;
    this.frontMan = frontMan;
    this.agentNames = agentNames;
    this.onAppend = onAppend;
    this.onStatus = onStatus;
    this.agents = new Map();
    this.tails = new Map();
    this.spanAgent = new Map();
    this.spanParent = new Map();
  }

  async init() {
    for (const agent of this.agentNames) {
      const id = `${this.networkName}::${agent}`;
      let record = await store.getAgent(id);
      if (!record) {
        const identity = await generateIdentity();
        record = {
          id,
          network: this.networkName,
          agent,
          did: identity.did,
          publicKeyHex: identity.publicKeyHex,
          publicKeyRaw: identity.publicKeyRaw,
          privateKey: identity.privateKey,
          seq: 0,
          head: GENESIS_PREV,
          createdAt: new Date().toISOString(),
        };
        await store.putAgent(record);
      }
      const entries = await store.getEntries(record.did);
      if (entries.length) {
        const last = entries[entries.length - 1];
        record.seq = last.seq + 1;
        record.head = last.hash;
        await store.putAgent(record);
      }
      this.agents.set(agent, record);
      this.tails.set(agent, Promise.resolve());
    }
  }

  agentFor(event) {
    if (event.agent && this.agents.has(event.agent)) return event.agent;
    let parent = event.parent;
    const seen = new Set();
    while (parent && !seen.has(parent)) {
      seen.add(parent);
      if (this.spanAgent.has(parent)) return this.spanAgent.get(parent);
      parent = this.spanParent.get(parent);
    }
    return this.frontMan;
  }

  handle(event) {
    if (!shouldLog(event)) return;
    if (event.kind === "remote_fetch" || event.kind === "consent") {
      // Prompt 2 (item 7) will exchange signed receipts here.
      onPeerInteraction(event);
    }
    if (event.phase === "start" && event.id) {
      this.spanParent.set(event.id, event.parent ?? null);
      if (event.kind === "agent") {
        this.spanAgent.set(event.id, this.agents.has(event.agent) ? event.agent : this.frontMan);
      }
    }
    const agent = this.agentFor(event);
    const tail = this.tails.get(agent) || Promise.resolve();
    const next = tail
      .then(() => this.append(agent, event))
      .catch((error) => {
        console.error("Rastro: could not append ledger entry", error);
        this.onStatus?.({ ok: false, code: "append-failed", error: String(error?.message || error) });
      });
    this.tails.set(agent, next);
  }

  async append(agentName, event) {
    const record = this.agents.get(agentName);
    if (!record) return;

    let dataRef;
    try {
      dataRef = `sha256:${await sha256Hex(canonicalize(redact(event)))}`;
    } catch {
      dataRef = `sha256:${await sha256Hex(describe(event))}`;
    }

    const payload = createPayload({
      did: record.did,
      seq: record.seq,
      timestamp: new Date(Number.isFinite(event.wall) ? event.wall : Date.now()).toISOString(),
      what: describe(event),
      permission: permissionOf(event),
      dataRef,
      why: whyOf(event),
      prev: record.head,
    });
    const canonical = canonicalize(payload);
    const hash = await sha256Hex(canonical);
    const signature = toHex(
      await signBytes(record.privateKey, new TextEncoder().encode(canonical)),
    );
    const entry = { ...payload, hash, signature };

    await store.putEntry(entry);
    record.seq += 1;
    record.head = hash;
    await store.putAgent(record);
    this.onAppend?.(entry, agentName);
  }
}

/**
 * Initialize identities, load chain heads and subscribe to the TraceBus.
 *
 * @param {{trace: EventTarget, engine: object, onAppend?: Function, onStatus?: Function}} options
 * @returns {Promise<LedgerLogger|null>} The logger, or null when Ed25519 is unavailable.
 */
export async function initLedger({ trace, engine, onAppend, onStatus }) {
  if (!(await supportsEd25519())) {
    onStatus?.({ ok: false, code: "no-ed25519" });
    return null;
  }
  const network = engine?.top?.network;
  if (!network) {
    onStatus?.({ ok: false, code: "no-network" });
    return null;
  }
  const agentNames = (network.config?.tools || []).map((agent) => agent.name).filter(Boolean);
  const frontMan = network.findFrontMan() || agentNames[0];
  if (!frontMan || !agentNames.length) {
    onStatus?.({ ok: false, code: "no-agents" });
    return null;
  }
  const logger = new LedgerLogger({
    networkName: network.name,
    frontMan,
    agentNames,
    onAppend,
    onStatus,
  });
  await logger.init();
  const handler = (event) => logger.handle(event.detail);
  trace.addEventListener("event", handler);
  logger.detach = () => trace.removeEventListener("event", handler);
  onStatus?.({ ok: true, code: "ready" });
  return logger;
}
