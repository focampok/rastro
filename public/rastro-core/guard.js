// Permission guard (item 8).
//
// One pure decision function plus two wrappers:
//   - layer 1: wrapExecute(execute, definition) around site actions, including
//     inbound bridge calls (serveActionBridge passes callerOrigin);
//   - layer 2: wrap engine.actions.execute after boot, the only point that sees
//     remote actions.
//
// The policy is public/rastro-policy.json. It is loaded once with no
// credentials and no cache; a missing or broken policy denies everything.

import { canonicalize } from "./canonical.js";
import { sha256Hex } from "./chain.js";
import { appendDomainEntry } from "./logger.js";
import { redact, sanitizeText } from "./redact.js";

const WRITE_EFFECTS = new Set(["write", "irreversible"]);

function normalizeOrigin(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  const text = value.trim();
  if (text === "local") return "local";
  try {
    return new URL(text).origin;
  } catch {
    return text.replace(/\/$/, "");
  }
}

function isHttpOrigin(value) {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

function ruleMatches(rule, request, context) {
  if (!rule || typeof rule !== "object") return false;
  const action = String(request.action || "");
  if (Array.isArray(rule.except) && rule.except.includes(action)) return false;
  if (rule.action !== "*" && rule.action !== action) return false;
  const effect = String(request.effect || "");
  if (Array.isArray(rule.effects) && !rule.effects.includes("*") && !rule.effects.includes(effect)) {
    return false;
  }
  const from = rule.from || "*";
  if (from !== "*" && from !== request.direction) return false;
  const peers = Array.isArray(rule.peers) && rule.peers.length ? rule.peers : ["*"];
  const peer = context.peer;
  const peerMatches = peers.some((candidate) => {
    if (candidate === "*") return true;
    if (candidate === "local") return peer === context.siteOrigin;
    return normalizeOrigin(candidate) === peer;
  });
  return peerMatches;
}

/**
 * Pure permission decision.
 *
 * @param {{action: string, effect: string, availability?: string, layer?: string, direction?: string, targetOrigin?: string, callerOrigin?: string, agent?: string, args?: unknown}} request
 * @param {{manifest: object, policy: object, siteOrigin?: string}} context
 * @returns {{allow: boolean, ruleId: string, reason: string, checks: Array<object>}}
 */
export function decide(request, { manifest, policy, siteOrigin: contextSiteOrigin } = {}) {
  const checks = [];
  const fail = (ruleId, reason) => {
    checks.push({ rule: ruleId, ok: false, reason });
    return { allow: false, ruleId, reason, checks };
  };
  const pass = (ruleId, reason) => {
    checks.push({ rule: ruleId, ok: true, reason });
    return { allow: true, ruleId, reason, checks };
  };

  if (!manifest || typeof manifest !== "object") {
    return fail("no-manifest", "the published manifest is unavailable; deny all");
  }
  if (
    !policy ||
    typeof policy !== "object" ||
    !Array.isArray(policy.rules) ||
    policy.default !== "deny"
  ) {
    return fail("no-policy", "the local policy is unavailable; deny all");
  }

  const direction = ["local", "inbound", "outbound"].includes(request.direction)
    ? request.direction
    : "local";
  let siteOrigin = normalizeOrigin(contextSiteOrigin || request.siteOrigin || manifest.siteOrigin || "");
  const targetOrigin = normalizeOrigin(request.targetOrigin || "");
  if (!siteOrigin && (direction === "local" || direction === "inbound")) {
    siteOrigin = targetOrigin;
  }
  const callerOrigin = normalizeOrigin(request.callerOrigin || "");
  const peer = direction === "inbound" ? callerOrigin : direction === "outbound" ? targetOrigin : siteOrigin;

  if (direction !== "local" && (!peer || !isHttpOrigin(peer))) {
    return fail("peer-origin", `peer origin is not a valid http(s) origin: ${peer || "(empty)"}`);
  }

  if (direction === "local" && targetOrigin && targetOrigin !== siteOrigin) {
    return fail("target-not-local", `local action targets ${targetOrigin}, not ${siteOrigin}`);
  }

  if (direction === "inbound" || direction === "outbound") {
    const allowed = (manifest.allowed_peers || []).map(normalizeOrigin);
    const peerPolicy = manifest.peer_policy || manifest.web_policy || {};
    const denied = (peerPolicy.deny_origins || peerPolicy.denied_origins || []).map(normalizeOrigin);
    const open = peerPolicy.mode === "open";
    const allowedByManifest = allowed.includes(peer);
    const allowedByOpen = open && !denied.includes(peer);
    if (!allowedByManifest && !allowedByOpen) {
      return fail("peer-not-allowed", `origin ${peer} is not allowed by the published peer policy`);
    }
    checks.push({
      rule: "peer-origin",
      ok: true,
      reason: allowedByManifest ? "listed in allowed_peers" : "allowed by peer_policy open",
      peer,
    });
  }

  const context = { peer, siteOrigin };
  const matching = policy.rules.filter((rule) => ruleMatches(rule, { ...request, direction }, context));

  const deny = matching.find((rule) => rule.allow === false);
  if (deny) return fail(deny.id || "deny", deny.reason || "denied by policy");

  const allow = matching.find((rule) => rule.allow === true);
  if (allow) return pass(allow.id || "allow", allow.reason || "allowed by policy");

  return fail("default-deny", "no rule matched; default deny");
}

/**
 * Load the policy once, with no credentials and no cache.
 *
 * @param {string} url Policy URL.
 * @returns {Promise<{policy: object|null, hash: string|null, error: string|null}>}
 */
export async function loadPolicy(url) {
  try {
    const response = await fetch(url, { credentials: "omit", cache: "no-store" });
    if (!response.ok) throw new Error(`policy answered ${response.status}`);
    const text = await response.text();
    const policy = JSON.parse(text);
    if (!policy || policy.default !== "deny" || !Array.isArray(policy.rules)) throw new Error("policy is invalid: default must be deny and rules must be an array");
    const hash = await sha256Hex(text);
    return { policy, hash, error: null };
  } catch (error) {
    return { policy: null, hash: null, error: String(error?.message || error) };
  }
}

/**
 * Create a guard over one origin's manifest, policy and store.
 *
 * @param {{manifest: object, policy: object|null, policyHash: string|null, siteOrigin: string, store: object, network: string, frontMan: string, agentNames?: string[], getAgentForAction?: Function}} options
 * @returns {object} Guard with wrapExecute, installEngine, decide and status.
 */
export function createGuard({
  manifest,
  policy,
  policyHash,
  siteOrigin,
  store,
  network,
  frontMan,
  agentNames = [],
  getAgentForAction,
}) {
  const status = {
    active: Boolean(manifest && policy && policy.default === "deny" && Array.isArray(policy.rules) && store && network),
    mode: manifest && policy && policy.default === "deny" && Array.isArray(policy.rules) && store && network ? "active" : "deny-all",
    policyLoaded: Boolean(policy),
    policyHash: policyHash || "",
    hookInstalled: false,
    reason: !store || !network ? "audit store unavailable" : policy ? "" : "policy unavailable",
  };

  function evaluate(request) {
    if (status.mode !== "active") {
      return {
        allow: false,
        ruleId: "guard-inactive",
        reason: "the permission guard is inactive; deny all",
        checks: [{ rule: "guard-inactive", ok: false }],
      };
    }
    return decide({ ...request, siteOrigin }, { manifest, policy });
  }

  async function record(decision, request) {
    if (!store || !network) return false;
    const who = request.agent || "unattributed";
    const agentName = agentNames.includes(who) ? who : frontMan;
    if (!agentName) return false;
    try {
      const dataRef = `sha256:${await sha256Hex(canonicalize(redact(request.args || {})))}`;
      await appendDomainEntry({
        store,
        networkName: network,
        agentName,
        fields: {
          what: `action ${decision.allow ? "allowed" : "blocked"} ${sanitizeText(request.action, 120)}`,
          permission: `rule=${decision.ruleId}; who=${who}; layer=${request.layer}; effect=${request.effect}; target=${request.targetOrigin || ""}`,
          why: decision.reason || (decision.allow ? "allowed by policy" : "denied by policy"),
          dataRef,
        },
      });
      return true;
    } catch (error) {
      console.error("Rastro guard: could not record decision", error);
      return false;
    }
  }

  function wrapExecute(execute, definition) {
    return async (args, runtimeCtx = {}) => {
      const direction = runtimeCtx?.callerOrigin ? "inbound" : "local";
      const request = {
        action: definition.name,
        effect: definition.effect,
        availability: definition.availability,
        layer: "site-module",
        direction,
        targetOrigin: siteOrigin,
        callerOrigin: runtimeCtx?.callerOrigin,
        agent: runtimeCtx?.agent,
        args,
      };
      const decision = evaluate(request);
      if (!decision.allow) {
        const auditPersisted = await record(decision, request);
        return { ok: false, blocked: true, rule: decision.ruleId, reason: decision.reason, auditPersisted };
      }
      if (direction === "inbound" && WRITE_EFFECTS.has(definition.effect)) {
        const auditPersisted = await record(decision, request);
        if (!auditPersisted) return { ok: false, blocked: true, rule: "log-unavailable", reason: "The decision could not be saved to the audit ledger.", auditPersisted: false };
      }
      return execute(args, runtimeCtx);
    };
  }

  function installEngine(engine) {
    const original = engine?.actions?.execute;
    if (typeof original !== "function") {
      status.active = false;
      status.mode = "inactive";
      status.reason = "engine.actions.execute is missing or changed";
      return false;
    }
    engine.actions.execute = async (plan, confirm, invocationId) => {
      if (!Array.isArray(plan)) {
        status.active = false;
        status.mode = "inactive";
        status.reason = "engine action plan changed shape";
        return null;
      }
      const requests = plan.map(({ entry, args }) => {
        const targetOrigin = normalizeOrigin(entry.base);
        const direction = targetOrigin === normalizeOrigin(siteOrigin) ? "local" : "outbound";
        return {
          action: entry.name,
          effect: entry.effect,
          availability: entry.availability,
          layer: "engine",
          direction,
          targetOrigin,
          callerOrigin: null,
          agent: getAgentForAction?.(entry.name) || "unattributed",
          args,
        };
      });
      const decisions = requests.map(evaluate);
      const blocked = decisions.some((decision) => !decision.allow);
      if (blocked) {
        const receipts = [];
        for (let index = 0; index < plan.length; index += 1) {
          if (!decisions[index].allow) {
            receipts.push({
              action: plan[index].entry.ref,
              status: "blocked",
              rule: decisions[index].ruleId,
              reason: decisions[index].reason,
              auditPersisted: await record(decisions[index], requests[index]),
            });
          } else {
            const persisted = await record(decisions[index], requests[index]);
            receipts.push(persisted
              ? { action: plan[index].entry.ref, status: "not_started", auditPersisted: true }
              : { action: plan[index].entry.ref, status: "blocked", rule: "log-unavailable", reason: "The decision could not be saved to the audit ledger.", auditPersisted: false });
          }
        }
        return receipts;
      }
      for (let index = 0; index < requests.length; index += 1) {
        if (!await record(decisions[index], requests[index])) {
          return [{ action: plan[index].entry.ref, status: "blocked", rule: "log-unavailable", reason: "The decision could not be saved to the audit ledger.", auditPersisted: false }];
        }
      }
      const receipts = await original.call(engine.actions, plan, confirm, invocationId);
      // Attach the rule that allowed each step, so the UI can show it without
      // changing the upstream receipt shape.
      if (Array.isArray(receipts)) {
        receipts.forEach((receipt, index) => {
          if (receipt && !receipt.rule && decisions[index]) receipt.rule = decisions[index].ruleId;
        });
      }
      return receipts;
    };
    status.hookInstalled = true;
    return true;
  }

  return { status, decide: evaluate, wrapExecute, installEngine };
}

/**
 * Fetch the manifest and policy and create the guard.
 *
 * @param {{manifestUrl: string, policyUrl: string, siteOrigin: string, store: object, network: string, frontMan: string, agentNames?: string[], getAgentForAction?: Function}} options
 * @returns {Promise<object>} Guard.
 */
export async function createGuardFromUrls({
  manifestUrl,
  policyUrl,
  siteOrigin,
  store,
  network,
  frontMan,
  agentNames = [],
  getAgentForAction,
}) {
  let manifest = null;
  let manifestError = null;
  try {
    const response = await fetch(manifestUrl, { credentials: "omit", cache: "no-store" });
    if (!response.ok) throw new Error(`manifest answered ${response.status}`);
    manifest = await response.json();
  } catch (error) {
    manifestError = String(error?.message || error);
  }
  const loaded = await loadPolicy(policyUrl);
  const guard = createGuard({
    manifest,
    policy: loaded.policy,
    policyHash: loaded.hash,
    siteOrigin,
    store,
    network,
    frontMan,
    agentNames,
    getAgentForAction,
  });
  if (manifestError && !guard.status.reason) guard.status.reason = manifestError;
  if (loaded.error && !guard.status.reason) guard.status.reason = loaded.error;
  return guard;
}
