// The automatic registrar.
//
// Subscribes to the runtime TraceBus after boot() and turns selected trace
// events into signed, hash-linked entries. The model does not have to call a
// tool. One identity and one chain per agent of this origin.
//
// The private key is non-extractable and stays in the store. Raw content is
// never persisted: every entry keeps a hash of the redacted event as dataRef,
// and what/permission/why pass through the same sanitizer.

import { canonicalize } from "./canonical.js";
import { createPayload, GENESIS_PREV, sha256Hex } from "./chain.js";
import { generateIdentity, signBytes, supportsEd25519, toHex } from "./id.js";
import { interactionHash } from "./receipts.js";
import { redact, sanitizeText } from "./redact.js";

const SPAN_KINDS = new Set(["agent", "model_call", "tool", "remote_call", "remote_fetch", "rest_call"]);
const NOTE_KINDS = new Set([
  "consent",
  "action_receipts",
  "composition_limit",
  "composition_skip",
  "presentation_proposal",
  "link",
  "router_correction",
]);

function shouldLog(event) {
  if (!event || typeof event !== "object") return false;
  if (event.phase === "start" || event.phase === "end" || event.phase === "fail") {
    return SPAN_KINDS.has(event.kind);
  }
  if (event.phase === "note") return NOTE_KINDS.has(event.kind);
  return false;
}

function hostOf(value) {
  if (typeof value !== "string") return "";
  const text = value.trim();
  if (!text) return "";
  if (!/^https?:\/\//i.test(text)) return text.slice(0, 200);
  try {
    return new URL(text).host;
  } catch {
    return text.slice(0, 200);
  }
}

function originOf(value) {
  if (typeof value !== "string") return "";
  const text = value.trim();
  if (!text) return "";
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

function peerHostFor(event, siteHost) {
  const fromOrigin = hostOf(event.origin);
  if (fromOrigin && fromOrigin !== siteHost) return fromOrigin;
  const fromPeer = hostOf(event.peerOrigin);
  if (fromPeer && fromPeer !== siteHost) return fromPeer;
  return "";
}

function describe(event, siteHost) {
  const phase = event.phase || "";
  const peer = peerHostFor(event, siteHost);
  const base = (() => {
    switch (event.kind) {
      case "agent":
        return `agent ${event.agent || "?"} ${phase}`;
      case "model_call":
        return `model call ${phase}${event.mock ? " (mock)" : ""}`;
      case "tool":
        return `tool ${event.tool || "?"} ${phase}`;
      case "remote_call":
        return `remote call ${phase} ${hostOf(event.peerOrigin)}`.trim();
      case "remote_fetch":
        return `remote fetch ${phase} ${originOf(event.url || event.peerOrigin || "")}`.trim();
      case "rest_call":
        return `REST call ${phase}`;
      case "consent":
        return `consent ${event.decision || "?"} ${hostOf(event.peerOrigin)}`.trim();
      case "action_receipts": {
        const count = Array.isArray(event.receipts) ? event.receipts.length : 0;
        return `action receipts (${count})`;
      }
      case "composition_limit":
        return `composition limit (${sanitizeText(event.reason, 120) || "no reason"})`;
      case "composition_skip":
        return `composition skip (${sanitizeText(event.reason, 120) || "no reason"})`;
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
  })();
  const peerAgentSpan = peer && ["agent", "tool"].includes(event.kind);
  return sanitizeText(peerAgentSpan ? `peer:${peer} ${base}` : base, 300);
}

function permissionOf(event, siteHost) {
  const parts = [];
  if (event.origin) parts.push(`origin=${originOf(event.origin)}`);
  if (event.peerOrigin) parts.push(`peer=${hostOf(event.peerOrigin)}`);
  if (event.kind) parts.push(`kind=${event.kind}`);
  if (event.effect) parts.push(`effect=${event.effect}`);
  if (event.toolKind) parts.push(`toolKind=${event.toolKind}`);
  if (event.decision) parts.push(`decision=${event.decision}`);
  const peer = peerHostFor(event, siteHost);
  if (peer && ["agent", "tool"].includes(event.kind)) parts.push("peer-interaction; observed-in-caller-browser");
  return sanitizeText(parts.join("; ") || "unspecified", 400);
}

function whyOf(event) {
  if (typeof event.reason === "string" && event.reason.trim()) {
    return sanitizeText(event.reason.trim(), 300);
  }
  return "not provided by trace";
}

/**
 * Ensure an agent identity exists and that its private key is non-extractable.
 * Existing extractable demo identities are rotated and their old chain dropped.
 *
 * @param {object} store Store interface.
 * @param {string} networkName Network name.
 * @param {string} agentName Agent name.
 * @returns {Promise<object>} Agent record.
 */
export async function ensureAgentIdentity(store, networkName, agentName) {
  const id = `${networkName}::${agentName}`;
  let record = await store.getAgent(id);
  let rotated = false;
  if (record && record.privateKey?.extractable !== false) {
    await store.deleteEntries(record.did);
    record = null;
    rotated = true;
  }
  if (!record) {
    const identity = await generateIdentity();
    record = {
      id,
      network: networkName,
      agent: agentName,
      did: identity.did,
      publicKeyHex: identity.publicKeyHex,
      publicKeyRaw: identity.publicKeyRaw,
      privateKey: identity.privateKey,
      seq: 0,
      head: GENESIS_PREV,
      createdAt: new Date().toISOString(),
      ...(rotated ? { rotatedAt: new Date().toISOString() } : {}),
    };
    await store.putAgent(record);
  }
  return record;
}

/**
 * Append a domain entry without a LedgerLogger instance. Used by the guard in
 * the page and in the action bridge frame.
 *
 * @param {{store: object, networkName: string, agentName: string, fields: object}} options
 * @returns {Promise<object>} The new entry.
 */
export async function appendDomainEntry({ store, networkName, agentName, fields }) {
  const record = await ensureAgentIdentity(store, networkName, agentName);
  return appendToStore(store, record, fields);
}

/**
 * Append one signed entry using the store's lock and an add-only write.
 *
 * @param {object} store Store interface.
 * @param {object} record Agent record with a non-extractable private key.
 * @param {{what: string, permission: string, why: string, dataRef: string, timestamp?: string}} fields
 * @returns {Promise<object>} The new entry.
 */
export async function appendToStore(store, record, fields) {
  return store.withLock(`rastro-${record.did}`, async () => {
    const fresh = (await store.getAgent(record.id)) || record;
    if (fresh.privateKey?.extractable !== false) {
      throw new Error("Ledger identity is not non-extractable; refusing to sign.");
    }
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const last = await store.getLastEntry(fresh.did);
      const seq = last ? last.seq + 1 : 0;
      const prev = last ? last.hash : GENESIS_PREV;
      const payload = createPayload({
        did: fresh.did,
        seq,
        timestamp: fields.timestamp || new Date().toISOString(),
        what: sanitizeText(fields.what, 300),
        permission: sanitizeText(fields.permission, 400),
        dataRef: sanitizeText(fields.dataRef, 200),
        why: sanitizeText(fields.why, 300),
        prev,
      });
      const canonical = canonicalize(payload);
      const hash = await sha256Hex(canonical);
      const signature = toHex(
        await signBytes(fresh.privateKey, new TextEncoder().encode(canonical)),
      );
      const entry = { ...payload, hash, signature };
      try {
        await store.addEntry(entry);
      } catch (error) {
        if (attempt === 0 && (error?.name === "ConstraintError" || /duplicate/i.test(String(error?.message || error)))) continue;
        throw error;
      }
      fresh.seq = seq + 1;
      fresh.head = hash;
      await store.putAgent(fresh);
      record.seq = fresh.seq;
      record.head = fresh.head;
      record.did = fresh.did;
      return entry;
    }
    throw new Error("Could not append a unique ledger entry.");
  });
}

export class LedgerLogger {
  constructor({
    store,
    networkName,
    siteOrigin,
    frontMan,
    agentNames,
    onAppend,
    onStatus,
    onRemoteCall,
  }) {
    this.store = store;
    this.networkName = networkName;
    this.siteOrigin = siteOrigin;
    this.siteHost = hostOf(siteOrigin);
    this.frontMan = frontMan;
    this.agentNames = agentNames;
    this.onAppend = onAppend;
    this.onStatus = onStatus;
    this.onRemoteCall = onRemoteCall;
    this.records = new Map();
    this.tails = new Map();
    this.spanAgent = new Map();
    this.spanParent = new Map();
    this.lastToolAgentByAction = new Map();
    this.remoteInteractions = [];
    this.interactionTasks = new Set();
    this.policyHash = "";
  }

  async init() {
    for (const agent of this.agentNames) {
      const record = await ensureAgentIdentity(this.store, this.networkName, agent);
      const last = await this.store.getLastEntry(record.did);
      record.seq = last ? last.seq + 1 : 0;
      record.head = last ? last.hash : GENESIS_PREV;
      await this.store.putAgent(record);
      this.records.set(agent, record);
      this.tails.set(agent, Promise.resolve());
    }
  }

  agentFor(event) {
    if (event.agent && this.records.has(event.agent)) return event.agent;
    let parent = event.parent;
    const seen = new Set();
    while (parent && !seen.has(parent)) {
      seen.add(parent);
      if (this.spanAgent.has(parent)) return this.spanAgent.get(parent);
      parent = this.spanParent.get(parent);
    }
    return this.frontMan;
  }

  agentForAction(action) {
    if (this.lastToolAgentByAction.has(`website_${action}`)) {
      return this.lastToolAgentByAction.get(`website_${action}`);
    }
    if (this.lastToolAgentByAction.has(action)) return this.lastToolAgentByAction.get(action);
    return "unattributed";
  }

  getRecord(agent) {
    return this.records.get(agent) || null;
  }

  /** Wait for every queued append and interaction hash (used by tests and the e2e). */
  async flush() {
    await Promise.all([...this.tails.values(), ...this.interactionTasks]);
  }

  getHead(agent) {
    const record = this.records.get(agent);
    return record ? { seq: record.seq, hash: record.head } : null;
  }

  latestRemoteInteraction(peerHost) {
    if (!peerHost) return this.remoteInteractions[this.remoteInteractions.length - 1] || null;
    for (let index = this.remoteInteractions.length - 1; index >= 0; index -= 1) {
      if (this.remoteInteractions[index].peerHost === peerHost) return this.remoteInteractions[index];
    }
    return null;
  }

  handle(event) {
    if (!shouldLog(event)) return;
    if (event.phase === "start" && event.id) {
      this.spanParent.set(event.id, event.parent ?? null);
      if (event.kind === "agent") {
        this.spanAgent.set(event.id, this.records.has(event.agent) ? event.agent : this.frontMan);
      }
      if (event.kind === "tool" && event.tool) {
        this.lastToolAgentByAction.set(event.tool, this.agentFor(event));
      }
    }

    if (event.kind === "remote_call" && event.phase === "end") {
      const peerHost = hostOf(event.peerOrigin);
      const task = interactionHash({
        peerOrigin: peerHost,
        network: event.network,
        requestPayload: event.requestPayload,
        responsePreview: event.responsePreview,
      })
        .then(({ hash, requestHash, responseHash }) => {
          const interaction = {
            hash,
            peerHost,
            peerOrigin: peerHost,
            network: event.network || "",
            at: new Date(Number.isFinite(event.wall) ? event.wall : Date.now()).toISOString(),
            requestHash,
            responseHash,
            spanId: event.id,
          };
          this.remoteInteractions.push(interaction);
          if (this.remoteInteractions.length > 20) this.remoteInteractions.shift();
          this.onRemoteCall?.(interaction);
        })
        .catch((error) => {
          this.onStatus?.({ ok: false, code: "interaction-hash-failed", error: String(error?.message || error) });
        })
        .finally(() => {
          this.interactionTasks.delete(task);
        });
      this.interactionTasks.add(task);
    }

    const agent = this.agentFor(event);
    this.enqueue(agent, () => this.append(agent, event));
  }

  enqueue(agent, task) {
    const tail = this.tails.get(agent) || Promise.resolve();
    const next = tail.then(task).catch((error) => {
      console.error("Rastro: ledger append failed", error);
      this.onStatus?.({ ok: false, code: "append-failed", error: String(error?.message || error) });
    });
    this.tails.set(agent, next);
    return next;
  }

  async append(agentName, event) {
    const record = this.records.get(agentName);
    if (!record) return null;
    let dataRef;
    try {
      dataRef = `sha256:${await sha256Hex(canonicalize(redact(event)))}`;
    } catch {
      dataRef = `sha256:${await sha256Hex("unreadable-event")}`;
    }
    const entry = await appendToStore(this.store, record, {
      what: describe(event, this.siteHost),
      permission: permissionOf(event, this.siteHost),
      why: whyOf(event),
      dataRef,
      timestamp: new Date(Number.isFinite(event.wall) ? event.wall : Date.now()).toISOString(),
    });
    this.onAppend?.(entry, agentName);
    return entry;
  }

  appendSynthetic(agentName, fields) {
    const agent = this.records.has(agentName) ? agentName : this.frontMan;
    const record = this.records.get(agent);
    if (!record) return Promise.resolve(null);
    return this.enqueue(agent, async () => {
      const entry = await appendToStore(this.store, record, fields);
      this.onAppend?.(entry, agent);
      return entry;
    });
  }

  logGuardDecision(decision, request) {
    const who = request.agent || "unattributed";
    const agent = this.records.has(who) ? who : this.frontMan;
    const dataRefPromise = sha256Hex(canonicalize(redact(request.args || {})));
    return dataRefPromise.then((digest) =>
      this.appendSynthetic(agent, {
        what: `action ${decision.allow ? "allowed" : "blocked"} ${request.action}`,
        permission: `rule=${decision.ruleId}; who=${who}; layer=${request.layer}; effect=${request.effect}; target=${request.targetOrigin || ""}`,
        why: decision.reason || (decision.allow ? "allowed by policy" : "denied by policy"),
        dataRef: `sha256:${digest}`,
      }),
    );
  }

  notePolicy(policyHash) {
    this.policyHash = policyHash || "";
    const what = policyHash ? `policy loaded sha256:${policyHash}` : "policy unavailable (deny all)";
    return this.appendSynthetic(this.frontMan, {
      what,
      permission: "kind=policy; layer=startup",
      why: policyHash ? "policy loaded at startup" : "policy could not be loaded; guard fails closed",
      dataRef: `sha256:${policyHash || "unavailable"}`,
    });
  }
}

/**
 * Initialize identities, load chain heads and subscribe to the TraceBus.
 *
 * @param {{trace: EventTarget, engine: object, store: object, onAppend?: Function, onStatus?: Function, onRemoteCall?: Function}} options
 * @returns {Promise<LedgerLogger|null>} Logger, or null when Ed25519 is unavailable.
 */
export async function initLedger({ trace, engine, store, onAppend, onStatus, onRemoteCall }) {
  if (!(await supportsEd25519())) {
    onStatus?.({ ok: false, code: "no-ed25519" });
    return null;
  }
  const network = engine?.top?.network;
  if (!network) {
    onStatus?.({ ok: false, code: "no-network" });
    return null;
  }
  const agentNames = (network.config?.tools || [])
    .filter((agent) => agent?.name && !(typeof agent.toolbox === "string" && !agent.function))
    .map((agent) => agent.name);
  const frontMan = network.findFrontMan() || agentNames[0];
  if (!frontMan || !agentNames.length) {
    onStatus?.({ ok: false, code: "no-agents" });
    return null;
  }
  let siteOrigin = engine.originUrl;
  try {
    siteOrigin = new URL(engine.originUrl || globalThis.location.origin).origin;
  } catch {
    siteOrigin = engine.originUrl || "";
  }
  const logger = new LedgerLogger({
    store,
    networkName: network.name,
    siteOrigin,
    frontMan,
    agentNames,
    onAppend,
    onStatus,
    onRemoteCall,
  });
  await logger.init();
  const handler = (event) => logger.handle(event.detail);
  trace.addEventListener("event", handler);
  logger.detach = () => trace.removeEventListener("event", handler);
  onStatus?.({ ok: true, code: "ready" });
  return logger;
}
