import "./styles.css";
import { getLang, initI18n, onLangChange, t } from "./i18n.js";
import { generateEvidenceReport } from "./evidence-report.js";
import { guardUiState, translateGuardReason, witnessButtonDisabled } from "./guard-state.js";

const CORE_URL = `${location.origin}/rastro-core/index.js`;
const RUNTIME_URL = `${location.origin}/runtime/index.js`;
const PARTNER_URL = "__PARTNER_ORIGIN__/partner_archive";
const SHOW_STEP = 8;

let core = null;
let store = null;
let engine = null;
let logger = null;
let guard = null;
let renderTimer = null;
let lastInteraction = null;
let witnessBusy = false;
let bootState = { key: "chat.booting", values: {}, state: "" };
let detailCounter = 0;
const unpersistedGuardDecisions = [];
const shownCounts = new Map();

initI18n();
bindControls();
onLangChange(renderAll);
start();

function byId(id) {
  return document.getElementById(id);
}

function setStatus(element, text, state = "") {
  if (!element) return;
  element.textContent = text;
  if (state) element.dataset.state = state;
  else delete element.dataset.state;
}

function setBootStatus(key, values = {}, state = "") {
  bootState = { key, values, state };
  setStatus(byId("boot-status"), t(key, values), state);
}

function renderBootStatus() {
  setStatus(byId("boot-status"), t(bootState.key, bootState.values), bootState.state);
}

function short(value) {
  const text = String(value || "");
  if (!text) return t("common.noData");
  if (text.length <= 28) return text;
  return `${text.slice(0, 14)}…${text.slice(-8)}`;
}

async function copyText(value) {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    try {
      const area = document.createElement("textarea");
      area.value = value;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.append(area);
      area.select();
      const copied = document.execCommand("copy");
      area.remove();
      return copied;
    } catch {
      return false;
    }
  }
}

function copyButton(value, label) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "copy-btn";
  button.textContent = t("ledger.copy");
  button.setAttribute("aria-label", label);
  button.addEventListener("click", async () => {
    const copied = await copyText(value);
    button.textContent = copied ? t("ledger.copied") : t("ledger.copyFailed");
    if (!copied) selectCopyValue(value);
    setTimeout(() => {
      button.textContent = t("ledger.copy");
    }, 1200);
  });
  return button;
}

function selectCopyValue(value) {
  const area = document.createElement("textarea");
  area.value = value;
  area.setAttribute("aria-label", t("ledger.copyFailed"));
  area.style.width = "100%";
  area.style.minHeight = "3rem";
  document.body.append(area);
  area.focus();
  area.select();
}

function scheduleRender() {
  clearTimeout(renderTimer);
  renderTimer = setTimeout(() => {
    renderLedger();
    renderGuardDecisions();
  }, 150);
}

async function start() {
  setBootStatus("chat.booting");
  try {
    core = await import(/* @vite-ignore */ CORE_URL);
    const { boot } = await import(/* @vite-ignore */ RUNTIME_URL);
    const booted = await boot("#agent-app", {
      originUrl: new URL("./", location.href).href,
      sandboxWorkerUrl: "/runtime/sandbox-worker.js",
    });
    engine = booted.engine;
    store = core.createIndexedDbStore();

    const manifest = await (
      await fetch("/agent-manifest.json", { cache: "no-store" })
    ).json();
    const entry = manifest.networks[0];
    const agentNames = (engine.top?.network?.config?.tools || [])
      .filter((agent) => agent?.name && !(typeof agent.toolbox === "string" && !agent.function))
      .map((agent) => agent.name);

    guard = await core.createGuardFromUrls({
      manifestUrl: "/agent-manifest.json",
      policyUrl: "/rastro-policy.json",
      siteOrigin: location.origin,
      store,
      network: entry.name,
      frontMan: entry.front_man,
      agentNames,
      getAgentForAction: (action) => logger?.agentForAction(action) || "unattributed",
    });
    guard.installEngine(engine);

    logger = await core.initLedger({
      trace: booted.trace,
      engine,
      store,
      onAppend: scheduleRender,
      onStatus: (status) => {
        if (status.code === "no-ed25519") {
          setStatus(byId("ledger-status"), t("ledger.noEd25519"), "error");
          disableLedgerActions();
          return;
        }
        if (status.error) {
          setStatus(byId("ledger-status"), t("ledger.loggerError", { error: status.error }), "error");
        }
      },
      onRemoteCall: (interaction) => {
        lastInteraction = interaction;
        updateWitnessPanel();
      },
    });
    if (logger) await logger.notePolicy(guard.status.policyHash);

    window.__rastro = {
      store,
      logger,
      guard,
      core,
      getLedgerState: () => core.getLedgerState(store),
      exportObject: () => core.exportLedger(store),
      exportLedger: () => core.downloadLedger(store),
      getLastInteraction: () => lastInteraction,
    };
    for (const id of ["evidence-report-btn", "hero-report-btn"]) {
      const button = byId(id);
      if (button) button.disabled = false;
    }

    setBootStatus("chat.ready", {}, "ok");
    if (!guard.status.hookInstalled) {
      setStatus(
        byId("guard-status"),
        t("guard.inactive", { reason: translateGuardReason(guard.status.reason || "hook missing", getLang()) }),
        "error",
      );
    }
    await renderAll();
  } catch (error) {
    console.error("Rastro: runtime boot failed", error);
    setBootStatus("chat.error", { error: error?.message || String(error) }, "error");
    await renderAll();
  }
}

function bindControls() {
  for (const id of ["evidence-report-btn", "hero-report-btn"]) {
    const button = byId(id);
    if (button) button.disabled = true;
  }
  byId("export-btn")?.addEventListener("click", async () => {
    try {
      await core.downloadLedger(store);
      setStatus(byId("ledger-status"), t("ledger.exported"), "ok");
    } catch (error) {
      setStatus(byId("ledger-status"), String(error?.message || error), "error");
    }
  });
  byId("evidence-report-btn")?.addEventListener("click", generateReport);
  byId("hero-report-btn")?.addEventListener("click", generateReport);
  byId("peer-btn")?.addEventListener("click", loadPartner);
  byId("tamper-btn")?.addEventListener("click", tamperDemo);
  byId("restore-btn")?.addEventListener("click", restoreDemo);
  byId("witness-btn")?.addEventListener("click", exchangeReceipts);
  byId("rewrite-btn")?.addEventListener("click", rewriteDemo);
  byId("restore-rewrite-btn")?.addEventListener("click", restoreRewriteDemo);
  byId("guard-read")?.addEventListener("click", () => runGuardTest("get_ledger_state", {}));
  byId("guard-write")?.addEventListener("click", () => runGuardTest("simulate_archive_request", {}));
  byId("guard-partner")?.addEventListener("click", () => runGuardTest("release_record", { id: "SIM-001" }));
  byId("guard-purge")?.addEventListener("click", () => runGuardTest("simulate_purge_ledger", {}));
}

async function generateReport() {
  try {
    const ledger = await core.exportLedger(store);
    const verification = await core.verifyDocuments([ledger]);
    let policy = null;
    try {
      const response = await fetch("/rastro-policy.json", { cache: "no-store" });
      if (response.ok) policy = await response.json();
    } catch { policy = null; }
    const agentInfo = await store.getAllAgents();
    const { json, markdown } = generateEvidenceReport({ ledger, verification, policy, policyHash: guard?.status.policyHash, origin: location.origin, language: getLang(), agentInfo });
    downloadReport(`rastro-evidence-${getLang()}.json`, JSON.stringify(json, null, 2), "application/json");
    downloadReport(`rastro-evidence-${getLang()}.md`, markdown, "text/markdown");
    setStatus(byId("ledger-status"), t("report.ready"), "ok");
  } catch (error) {
    setStatus(byId("ledger-status"), String(error?.message || error), "error");
  }
}

function downloadReport(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function disableLedgerActions() {
  for (const id of ["tamper-btn", "peer-btn", "witness-btn", "rewrite-btn"]) {
    const element = byId(id);
    if (element) element.disabled = true;
  }
}

async function loadPartner() {
  if (!engine) {
    setStatus(byId("ledger-status"), t("ledger.peerError", { error: "runtime not ready" }), "error");
    return;
  }
  if (!window.confirm(t("ledger.peerConfirm"))) return;
  setStatus(byId("ledger-status"), t("ledger.peer"));
  try {
    await engine.resolveRemote(PARTNER_URL, [], null);
    setStatus(byId("ledger-status"), t("ledger.peerOk"), "ok");
  } catch (error) {
    setStatus(
      byId("ledger-status"),
      t("ledger.peerError", { error: error?.message || String(error) }),
      "error",
    );
  }
  scheduleRender();
  updateWitnessPanel();
  renderGuardPanel();
}

async function tamperDemo() {
  if (!window.confirm(t("ledger.tamperConfirm"))) return;
  const result = await core.tamperLedger(store);
  if (!result) {
    setStatus(byId("ledger-status"), t("ledger.tamperEmpty"), "error");
  } else if (result.alreadyTampered) {
    setStatus(byId("ledger-status"), t("ledger.tamperAlready"), "error");
  } else {
    setStatus(byId("ledger-status"), t("ledger.tamperOk"), "ok");
  }
  await renderAll();
}

async function restoreDemo() {
  const restored = await core.restoreLedger(store);
  setStatus(
    byId("ledger-status"),
    restored ? t("ledger.restoreOk") : t("ledger.tamperEmpty"),
    restored ? "ok" : "error",
  );
  await renderAll();
}

async function rewriteDemo() {
  if (!window.confirm(t("witness.rewriteConfirm"))) return;
  const result = await core.rewriteLedger(store);
  const status = byId("witness-status");
  if (result.needsRestore) setStatus(status, t("witness.rewriteNeedsRestore"), "error");
  else if (result.alreadyRewritten) setStatus(status, t("witness.rewriteAlready"), "error");
  else if (result.empty) setStatus(status, t("ledger.tamperEmpty"), "error");
  else setStatus(status, t("witness.rewriteDone"), "ok");
  await renderAll();
}

async function restoreRewriteDemo() {
  const restored = await core.restoreRewrite(store);
  setStatus(
    byId("witness-status"),
    restored ? t("witness.restoreRewriteDone") : t("witness.rewriteNeedsRestore"),
    restored ? "ok" : "error",
  );
  await renderAll();
}

function findAction(name, peerHost = "") {
  const entries = engine?.actions?.entries;
  if (!entries?.values) return null;
  for (const entry of entries.values()) {
    if (entry.name !== name) continue;
    let host = "";
    try {
      host = new URL(entry.base).host;
    } catch {
      host = String(entry.base || "");
    }
    if (!peerHost || host === peerHost) return entry;
  }
  return null;
}

function peerOriginOf(host) {
  if (typeof host !== "string" || !host) return "";
  if (/^https?:\/\//i.test(host)) return new URL(host).origin;
  return `${location.protocol}//${host}`;
}

async function updateWitnessPanel() {
  const status = byId("witness-status");
  const button = byId("witness-btn");
  const rewriteButton = byId("rewrite-btn");
  const restoreButton = byId("restore-rewrite-btn");
  if (!status || !core || !store) return;

  const rewrite = await core.rewriteInfo(store);
  if (rewriteButton) rewriteButton.disabled = Boolean(rewrite);
  if (restoreButton) restoreButton.hidden = !rewrite;

  if (rewrite) {
    setStatus(status, t("witness.rewriteDone"), "ok");
    if (button) button.hidden = true;
  } else if (!lastInteraction) {
    setStatus(status, t("witness.waiting"));
    if (button) button.hidden = true;
  } else if (!findAction("rastro_witness", lastInteraction.peerHost)) {
    await core.setWitnessState(store, lastInteraction.hash, "unavailable");
    setStatus(status, t("witness.unavailable"), "error");
    if (button) button.hidden = true;
  } else {
    const state = (await core.getWitnessState(store, lastInteraction.hash)) || "pending";
    if (state === "exchanged") {
      setStatus(status, t("witness.exchanged", { host: lastInteraction.peerHost }), "ok");
      if (button) button.hidden = true;
    } else {
      setStatus(status, state === "failed" ? t("witness.failed", { error: t("witness.retry") }) : t("witness.pending"));
      if (button) {
        button.hidden = false;
        button.disabled = witnessButtonDisabled(currentGuardUiMode(), witnessBusy);
        button.textContent = t("witness.button", { host: lastInteraction.peerHost });
      }
    }
  }

  const records = await store.listWitness();
  const front = logger?.getRecord(logger.frontMan);
  let protectedTo = -1;
  if (front) {
    for (const record of records) {
      const receipt = record.receipt;
      if (receipt?.issuer?.did === front.did) protectedTo = Math.max(protectedTo, receipt.head?.seq ?? -1);
      if (receipt?.seenHead?.did === front.did) protectedTo = Math.max(protectedTo, receipt.seenHead.seq ?? -1);
    }
  }
  const coverage = byId("witness-coverage");
  if (coverage) {
    coverage.textContent = front && protectedTo >= 0
      ? t("witness.coverage", { seq: protectedTo, did: short(front.did) })
      : t("witness.noCoverage");
  }
  const receipts = byId("witness-receipts");
  if (receipts) {
    receipts.textContent = t("witness.receipts", {
      issued: records.filter((record) => record.kind === "issued").length,
      held: records.filter((record) => record.kind === "held").length,
    });
  }
}

async function exchangeReceipts() {
  if (witnessBusy || !lastInteraction || !logger || !core) return;
  witnessBusy = true;
  const button = byId("witness-btn");
  if (button) button.disabled = true;
  const status = byId("witness-status");
  const interaction = lastInteraction;
  const peerOrigin = peerOriginOf(interaction.peerHost);
  try {
    const action = findAction("rastro_witness", interaction.peerHost);
    if (!action) {
      await core.setWitnessState(store, interaction.hash, "unavailable");
      setStatus(status, t("witness.unavailable"), "error");
      return;
    }
    const record = logger.getRecord(logger.frontMan);
    const head = logger.getHead(logger.frontMan);
    if (!record || !head || head.seq <= 0) {
      setStatus(status, t("witness.failed", { error: "ledger head not ready" }), "error");
      return;
    }

    const receiptA = await core.createReceipt({
      issuer: { did: record.did, agent: logger.frontMan, origin: location.origin },
      counterparty: { origin: peerOrigin },
      interaction: {
        hash: interaction.hash,
        at: interaction.at,
        network: interaction.network,
        direction: "outbound",
      },
      head: { seq: head.seq - 1, hash: head.hash },
      nonce: crypto.randomUUID(),
      issuedAt: new Date().toISOString(),
      privateKey: record.privateKey,
    });
    await core.storeReceipt(store, "issued", receiptA);
    await core.setWitnessState(store, interaction.hash, "pending");
    setStatus(status, t("witness.pending"));

    const plan = engine.actions.prepare({
      kind: "action",
      action: action.ref,
      arguments: { receipt: JSON.stringify(receiptA) },
    });
    const receipts = await engine.actions.execute(
      plan,
      engine.onActionConfirm,
      crypto.randomUUID(),
    );
    const receipt = receipts?.[0];
    const actionDenial = receipt?.status === "blocked" ? receipt : receipt?.result?.blocked ? receipt.result : null;
    if (actionDenial) {
      if (actionDenial.auditPersisted === false) {
        unpersistedGuardDecisions.unshift({
          what: "action blocked rastro_witness",
          permission: `rule=${actionDenial.rule || "?"}`,
          why: actionDenial.reason || "",
          timestamp: new Date().toISOString(),
        });
      }
      await core.setWitnessState(store, interaction.hash, "failed");
      setStatus(
        status,
        `${t("witness.blocked", { rule: actionDenial.rule || "?", reason: actionDenial.reason || "?" })}${actionDenial.auditPersisted === false ? ` · ${t("guard.auditMissing")}` : ""}`,
        "error",
      );
      await renderGuardDecisions();
      return;
    }
    if (receipt?.status !== "succeeded" || !receipt.result?.receipt) {
      await core.setWitnessState(store, interaction.hash, "failed");
      setStatus(
        status,
        t("witness.failed", { error: receipt?.error || receipt?.status || "declined" }),
        "error",
      );
      return;
    }

    let receiptB;
    try {
      receiptB = JSON.parse(receipt.result.receipt);
    } catch {
      await core.setWitnessState(store, interaction.hash, "failed");
      setStatus(status, t("witness.error", { error: "invalid JSON" }), "error");
      return;
    }
    const verified = await core.verifyReceipt(receiptB, { enforceTime: true });
    if (!verified.ok) {
      await core.setWitnessState(store, interaction.hash, "failed");
      setStatus(status, t("witness.error", { error: verified.error }), "error");
      return;
    }
    const checks = [
      receiptB.counterparty?.origin === location.origin,
      receiptB.counterparty?.did === record.did,
      receiptB.interaction?.hash === interaction.hash,
      receiptB.seenHead?.did === record.did,
      receiptB.seenHead?.seq === receiptA.head.seq,
      receiptB.seenHead?.hash === receiptA.head.hash,
    ];
    if (!checks.every(Boolean)) {
      await core.setWitnessState(store, interaction.hash, "failed");
      setStatus(status, t("witness.error", { error: "receipt does not match the exchange" }), "error");
      return;
    }

    await core.storeReceipt(store, "held", receiptB);
    const receiptIdB = await core.receiptId(receiptB);
    await logger.appendSynthetic(logger.frontMan, {
      what: `witness received from ${receiptB.issuer.origin}`,
      permission: `kind=witness; direction=inbound; issuer=${receiptB.issuer.did}; witness=${receiptB.issuer.agent}`,
      why: "signed receipt exchange",
      dataRef: `sha256:${receiptIdB}`,
    });
    await core.setWitnessState(store, interaction.hash, "exchanged");
    setStatus(status, t("witness.exchanged", { host: interaction.peerHost }), "ok");
    await renderAll();
  } catch (error) {
    await core.setWitnessState(store, interaction.hash, "failed");
    setStatus(status, t("witness.failed", { error: error?.message || String(error) }), "error");
  } finally {
    witnessBusy = false;
    await updateWitnessPanel();
  }
}

function renderGuardPanel() {
  const status = byId("guard-status");
  const badge = byId("guard-badge");
  if (!status) return;
  if (!guard) {
    setStatus(status, t("guard.loading"));
    return;
  }
  const uiState = guardUiState(guard.status.mode === "active" && !guard.status.hookInstalled ? "inactive" : guard.status.mode);
  if (uiState.messageKey === "guard.inactive") {
    setStatus(
      status,
      t("guard.inactive", { reason: translateGuardReason(guard.status.reason || "hook missing", getLang()) }),
      "error",
    );
    if (badge) badge.textContent = t("guard.badgeOff");
    for (const id of uiState.disabledControls) {
      const element = byId(id);
      if (element) element.disabled = true;
    }
    return;
  }
  if (guard.status.active) {
    setStatus(status, t("guard.policy", { hash: short(guard.status.policyHash) }), "ok");
    if (badge) badge.textContent = t("guard.badgeOn");
  } else {
    setStatus(
      status,
      t("guard.policyOff", { error: guard.status.reason || "policy unavailable" }),
      "error",
    );
    if (badge) badge.textContent = t("guard.badgeOff");
  }
}

function currentGuardUiMode() {
  if (!guard) return "inactive";
  return guard.status.mode === "active" && !guard.status.hookInstalled ? "inactive" : guard.status.mode;
}

async function runGuardTest(actionName, args) {
  const result = byId("guard-result");
  if (!engine || !guard) {
    setStatus(result, t("guard.loading"), "error");
    return;
  }
  const entry = findAction(actionName);
  if (!entry) {
    setStatus(
      result,
      actionName === "release_record" ? t("guard.needsPartner") : t("guard.unavailable"),
      "error",
    );
    return;
  }
  let confirmCalled = false;
  const confirm = async () => {
    confirmCalled = true;
    return true;
  };
  try {
    const plan = engine.actions.prepare({
      kind: "action",
      action: entry.ref,
      arguments: args || {},
    });
    const receipts = await engine.actions.execute(plan, confirm, crypto.randomUUID());
    const receipt = receipts?.[0];
    let statusText = receipt?.status || "?";
    if (receipt?.status === "blocked") statusText = t("guard.blocked");
    else if (receipt?.status === "succeeded") statusText = t("guard.allowed");
    const ruleText = receipt?.rule ? ` · ${t("guard.rule")}: ${receipt.rule}` : "";
    const reasonText = receipt?.reason ? ` · ${receipt.reason}` : "";
    const detail = `${t("guard.resultStatus", { status: statusText })}${ruleText}${reasonText}`;
    const confirmNote = harnessConfirmNote(confirmCalled);
    const auditNote = receipt?.auditPersisted === false ? ` · ${t("guard.auditMissing")}` : "";
    if (receipt?.auditPersisted === false) {
      unpersistedGuardDecisions.unshift({ what: `action blocked ${actionName}`, permission: `rule=${receipt.rule || "?"}`, why: receipt.reason || "", timestamp: new Date().toISOString() });
    }
    setStatus(
      result,
      `${detail}${auditNote}${confirmNote}`,
      receipt?.status === "blocked" ? "error" : "ok",
    );
  } catch (error) {
    setStatus(result, String(error?.message || error), "error");
  }
  await renderAll();
}

function harnessConfirmNote(called) {
  return ` · ${called ? t("guard.confirmYes") : t("guard.confirmNo")}`;
}

async function renderAll() {
  renderBootStatus();
  await renderLedger();
  await renderGuardPanel();
  await updateWitnessPanel();
  await renderGuardDecisions();
}

async function renderGuardDecisions() {
  const container = byId("guard-decisions");
  if (!container || !store) return;
  let agents = [];
  try {
    agents = await store.getAllAgents();
  } catch { agents = []; }
  const entries = [...unpersistedGuardDecisions.map((entry) => ({ ...entry, auditPersisted: false }))];
  for (const agent of agents) {
    let list = [];
    try {
      list = await store.getEntries(agent.did);
    } catch {
      list = [];
    }
    for (const entry of list) {
      if (String(entry.what).startsWith("action blocked") || String(entry.what).startsWith("action allowed")) {
        entries.push(entry);
      }
    }
  }
  entries.sort((left, right) => String(right.timestamp).localeCompare(String(left.timestamp)));
  container.replaceChildren();
  if (!entries.length) {
    container.append(message(t("guard.empty")));
    return;
  }
  for (const entry of entries.slice(0, 8)) {
    const item = document.createElement("div");
    item.className = "guard-decision";
    const what = document.createElement("strong");
    what.textContent = entry.what;
    const permission = document.createElement("span");
    permission.className = "mono";
    permission.textContent = entry.permission;
    const why = document.createElement("span");
    why.className = "muted";
    why.textContent = entry.auditPersisted === false ? `${entry.why} · ${t("guard.auditMissing")}` : entry.why;
    item.append(what, permission, why);
    container.append(item);
  }
}

function message(text, className = "empty") {
  const element = document.createElement("p");
  element.className = className;
  element.textContent = text;
  return element;
}

async function renderLedger() {
  const container = byId("ledger-agents");
  const count = byId("ledger-count");
  if (!container || !store) return;

  let agents = [];
  try {
    agents = await store.getAllAgents();
  } catch (error) {
    container.replaceChildren(message(t("ledger.loggerError", { error: error?.message || String(error) })));
    return;
  }
  agents = agents.filter((agent) => !String(agent.agent || "").startsWith("website_"));
  agents.sort((left, right) => String(left.agent).localeCompare(String(right.agent)));

  container.replaceChildren();
  let totalEntries = 0;
  for (const agent of agents) {
    let entries = [];
    try {
      entries = await store.getEntries(agent.did);
    } catch {
      entries = [];
    }
    totalEntries += entries.length;
    container.append(renderAgent(agent, entries));
  }

  if (!agents.length) container.append(message(t("ledger.empty")));
  if (count) {
    count.textContent = agents.length
      ? t("ledger.count", { entries: totalEntries, agents: agents.length })
      : "";
  }
  await renderTamperState();
}

async function renderTamperState() {
  if (!core || !store) return;
  try {
    const info = await core.tamperInfo(store);
    const tampered = Boolean(info);
    const restore = byId("restore-btn");
    if (restore) restore.hidden = !tampered;
    const banner = byId("tamper-banner");
    if (banner) banner.hidden = !tampered;
  } catch {
    // tamperInfo is optional for presentation; keep the buttons hidden on failure.
  }
}

function renderAgent(agent, entries) {
  if (!entries.length) {
    const block = document.createElement("details");
    block.className = "agent-block agent-empty";
    const summary = document.createElement("summary");
    const inner = document.createElement("span");
    inner.className = "agent-summary-inner";
    const name = document.createElement("span");
    name.className = "agent-name";
    name.textContent = agent.agent;
    const tag = document.createElement("span");
    tag.className = "tag";
    tag.textContent = `${t("ledger.entries")}: 0`;
    const did = document.createElement("span");
    did.className = "agent-did-short mono";
    did.textContent = short(agent.did);
    did.title = agent.did;
    inner.append(name, tag, did);
    summary.append(inner);
    block.append(summary);

    const meta = document.createElement("dl");
    meta.className = "agent-meta";
    meta.append(metaRow(t("ledger.did"), agent.did, t("ledger.copyDid")));
    meta.append(metaRow(t("ledger.head"), agent.head || t("common.noData"), t("ledger.copyHash")));
    block.append(meta);
    return block;
  }

  const block = document.createElement("section");
  block.className = "agent-block";

  const head = document.createElement("div");
  head.className = "agent-head";
  const name = document.createElement("h3");
  name.textContent = agent.agent;
  const tag = document.createElement("span");
  tag.className = "tag";
  tag.textContent = `${t("ledger.entries")}: ${entries.length}`;
  head.append(name, tag);

  const meta = document.createElement("dl");
  meta.className = "agent-meta";
  meta.append(metaRow(t("ledger.did"), agent.did, t("ledger.copyDid")));
  meta.append(metaRow(t("ledger.head"), agent.head || t("common.noData"), t("ledger.copyHash")));

  block.append(head, meta);

  const ordered = [...entries].reverse();
  const total = ordered.length;
  const configured = shownCounts.get(agent.did) || SHOW_STEP;
  const shown = Math.min(total, configured);

  const wrapper = document.createElement("div");
  wrapper.className = "table-wrap ledger-wrap";
  wrapper.tabIndex = 0;
  wrapper.setAttribute("role", "region");
  wrapper.setAttribute("aria-label", t("ledger.title"));

  const table = document.createElement("table");
  table.className = "ledger-table";
  const colgroup = document.createElement("colgroup");
  for (const cls of [
    "col-seq",
    "col-time",
    "col-what",
    "col-permission",
    "col-ref",
    "col-why",
    "col-hash",
    "col-detail",
  ]) {
    const col = document.createElement("col");
    col.className = cls;
    colgroup.append(col);
  }

  const thead = document.createElement("thead");
  const headerRow = document.createElement("tr");
  for (const key of [
    "ledger.col.seq",
    "ledger.col.time",
    "ledger.col.what",
    "ledger.col.permission",
    "ledger.col.dataRef",
    "ledger.col.why",
    "ledger.col.hash",
    "ledger.detail",
  ]) {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = t(key);
    headerRow.append(th);
  }
  thead.append(headerRow);

  const tbody = document.createElement("tbody");
  for (const entry of ordered.slice(0, shown)) {
    const whyText = entry.why === "not provided by trace" ? t("ledger.whyMissing") : entry.why;
    const row = document.createElement("tr");
    row.className = "entry-row";
    row.append(cell(String(entry.seq), "col-seq", t("ledger.col.seq")));
    row.append(timeCell(entry.timestamp));
    row.append(
      cell(abbreviateTokens(entry.what), "col-what", t("ledger.col.what"), entry.what),
    );
    row.append(
      cell(
        abbreviateTokens(entry.permission),
        "col-permission",
        t("ledger.col.permission"),
        entry.permission,
      ),
    );
    row.append(
      copyableCell(entry.dataRef, t("ledger.copyHash"), "col-ref", t("ledger.col.dataRef")),
    );
    row.append(cell(abbreviateTokens(whyText), "col-why", t("ledger.col.why"), whyText));
    row.append(
      copyableCell(entry.hash, t("ledger.copyHash"), "col-hash", t("ledger.col.hash")),
    );

    detailCounter += 1;
    const detailId = `ledger-detail-${detailCounter}`;
    const toggleCell = document.createElement("td");
    toggleCell.className = "col-detail cell-toggle";
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "detail-toggle";
    toggle.textContent = t("ledger.detail");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-controls", detailId);
    toggleCell.append(toggle);
    row.append(toggleCell);

    const detailRow = document.createElement("tr");
    detailRow.className = "detail-row";
    detailRow.id = detailId;
    detailRow.hidden = true;
    const detailCell = document.createElement("td");
    detailCell.colSpan = 8;
    detailCell.append(entryDetail(entry));
    detailRow.append(detailCell);

    toggle.addEventListener("click", () => {
      const opening = detailRow.hidden;
      detailRow.hidden = !opening;
      toggle.setAttribute("aria-expanded", String(opening));
    });

    tbody.append(row, detailRow);
  }
  table.append(colgroup, thead, tbody);
  wrapper.append(table);
  block.append(wrapper);

  if (total > shown) {
    const more = document.createElement("button");
    more.type = "button";
    more.className = "button small secondary show-more";
    more.textContent = t("ledger.showMore");
    more.addEventListener("click", () => {
      shownCounts.set(agent.did, shown + SHOW_STEP);
      renderLedger();
    });
    block.append(more);
  }
  return block;
}

function entryDetail(entry) {
  const detail = document.createElement("dl");
  detail.className = "entry-detail";
  const whyText = entry.why === "not provided by trace" ? t("ledger.whyMissing") : entry.why;
  detail.append(detailItem(t("ledger.col.what"), entry.what));
  detail.append(detailItem(t("ledger.col.permission"), entry.permission));
  detail.append(detailItem(t("ledger.col.dataRef"), entry.dataRef, entry.dataRef, t("ledger.copyHash")));
  detail.append(detailItem(t("ledger.col.why"), whyText));
  detail.append(detailItem(t("ledger.col.time"), formatFullTime(entry.timestamp)));
  detail.append(detailItem(t("ledger.col.hash"), entry.hash, entry.hash, t("ledger.copyHash")));
  if (entry.prev) {
    detail.append(detailItem(t("ledger.col.prev"), entry.prev, entry.prev, t("ledger.copyHash")));
  }
  return detail;
}

function detailItem(label, value, copyValue = "", copyLabel = "") {
  const wrapper = document.createElement("div");
  wrapper.className = "detail-item";
  const term = document.createElement("dt");
  term.textContent = label;
  const description = document.createElement("dd");
  if (copyValue) {
    description.className = "detail-mono";
    const text = document.createElement("span");
    text.className = "detail-value";
    text.textContent = value;
    text.title = value;
    description.append(text, copyButton(copyValue, copyLabel));
  } else {
    description.textContent = value;
  }
  wrapper.append(term, description);
  return wrapper;
}

function abbreviateTokens(value) {
  return String(value || "").replace(/\S{44,}/g, (token) => `${token.slice(0, 18)}…${token.slice(-8)}`);
}

function metaRow(label, value, copyLabel) {
  const wrapper = document.createElement("div");
  const term = document.createElement("dt");
  term.textContent = label;
  const description = document.createElement("dd");
  const text = document.createElement("span");
  text.className = "meta-value";
  text.textContent = short(value);
  text.title = value;
  description.append(text, copyButton(value, copyLabel));
  wrapper.append(term, description);
  return wrapper;
}

function cell(text, className = "", label = "", title = "") {
  const element = document.createElement("td");
  if (className) element.className = className;
  if (label) element.dataset.label = label;
  if (title) element.title = title;
  element.textContent = text;
  return element;
}

function timeCell(value) {
  const element = document.createElement("td");
  element.className = "col-time";
  element.dataset.label = t("ledger.col.time");
  const time = document.createElement("time");
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    time.textContent = String(value);
  } else {
    time.dateTime = date.toISOString();
    time.textContent = formatCompactTime(date);
    time.title = formatFullTime(value);
  }
  element.append(time);
  return element;
}

function copyableCell(value, label, className = "", columnLabel = "") {
  const element = document.createElement("td");
  element.className = `mono hash ${className}`.trim();
  if (columnLabel) element.dataset.label = columnLabel;
  const line = document.createElement("span");
  line.className = "hash-line";
  const text = document.createElement("span");
  text.textContent = shortHash(value);
  text.title = value;
  line.append(text, copyButton(value, label));
  element.append(line);
  return element;
}

function shortHash(value) {
  const text = String(value || "");
  if (!text) return t("common.noData");
  if (text.length <= 20) return text;
  return `${text.slice(0, 8)}…${text.slice(-6)}`;
}

function formatCompactTime(date) {
  const pad = (number) => String(number).padStart(2, "0");
  const day = pad(date.getDate());
  const month = pad(date.getMonth() + 1);
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  return getLang() === "es" ? `${day}/${month} ${time}` : `${month}/${day} ${time}`;
}

function formatFullTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  try {
    return date.toLocaleString(getLang() === "es" ? "es-GT" : "en-US", {
      dateStyle: "full",
      timeStyle: "medium",
    });
  } catch {
    return date.toISOString();
  }
}
