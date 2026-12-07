import "./styles.css";
import { getLang, initI18n, onLangChange, t } from "../rastro/i18n.js";
import { verifyLog } from "../rastro/verify.js";
import {
  clearSeenHeads,
  getAllSeen,
  getLastSeenMap,
  saveHead,
} from "../rastro/verifier-store.js";

let lastResult = null;
let lastStoreError = null;
let lastSaved = 0;

initI18n();
bindControls();
renderLastSeen();
onLangChange(() => {
  renderLastSeen();
  if (lastResult) renderResult(lastResult, lastStoreError, lastSaved);
});

function byId(id) {
  return document.getElementById(id);
}

function bindControls() {
  byId("verify-btn")?.addEventListener("click", runVerify);
  byId("clear-btn")?.addEventListener("click", clearInput);
  byId("log-file")?.addEventListener("change", loadFile);
  byId("reset-seen-btn")?.addEventListener("click", resetSeen);
}

async function loadFile(event) {
  const file = event.target?.files?.[0];
  if (!file) return;
  try {
    byId("log-input").value = await file.text();
    byId("file-status").textContent = t("verifier.fileLoaded");
    byId("file-status").dataset.state = "ok";
  } catch (error) {
    byId("file-status").textContent = String(error?.message || error);
    byId("file-status").dataset.state = "error";
  }
}

function clearInput() {
  byId("log-input").value = "";
  byId("log-file").value = "";
  byId("file-status").textContent = "";
  delete byId("file-status").dataset.state;
  lastResult = null;
  lastStoreError = null;
  lastSaved = 0;
  const container = byId("verify-result");
  container.replaceChildren(message(t("verifier.empty"), "muted"));
  delete container.dataset.state;
}

async function runVerify() {
  const text = byId("log-input").value.trim();
  if (!text) {
    renderMessage(t("verifier.empty"), "muted");
    return;
  }

  let log;
  try {
    log = JSON.parse(text);
  } catch (error) {
    renderMessage(t("verifier.parseError", { error: error?.message || String(error) }), "error");
    return;
  }

  let lastSeen = new Map();
  let storeError = null;
  try {
    lastSeen = await getLastSeenMap();
  } catch (error) {
    storeError = error;
  }

  const result = await verifyLog(log, lastSeen);
  let saved = 0;
  if (result.ok) {
    try {
      for (const update of result.headUpdates) {
        await saveHead(update);
        saved += 1;
      }
    } catch (error) {
      storeError = error;
    }
    await renderLastSeen();
  }

  lastResult = result;
  lastStoreError = storeError;
  lastSaved = saved;
  renderResult(result, storeError, saved);
}

function renderMessage(text, state = "") {
  const container = byId("verify-result");
  container.replaceChildren(message(text, "muted"));
  if (state === "error") container.dataset.state = "bad";
  else delete container.dataset.state;
}

function message(text, className = "") {
  const element = document.createElement("p");
  if (className) element.className = className;
  element.textContent = text;
  return element;
}

function renderResult(result, storeError, saved) {
  const container = byId("verify-result");
  container.replaceChildren();
  container.dataset.state = result.ok ? "ok" : "bad";

  if (result.ok) {
    const totalEntries = result.agents.reduce((total, agent) => total + agent.entries, 0);
    const title = document.createElement("p");
    const strong = document.createElement("strong");
    strong.textContent = t("verifier.valid", {
      agents: result.agents.length,
      entries: totalEntries,
    });
    title.append(strong);
    container.append(title);
  } else {
    const first = result.firstBreak;
    const title = document.createElement("p");
    const strong = document.createElement("strong");
    strong.textContent = t("verifier.invalid", {
      reason: first?.reason || "unknown",
    });
    title.append(strong);
    container.append(title);

    if (first?.kind === "rewrite") {
      container.append(message(t("verifier.rewrite", { did: first.did }), "verify-rewrite"));
    } else if (first?.did) {
      container.append(
        message(
          t("verifier.breakAt", {
            index: first.index ?? "?",
            did: first.did,
            seq: first.seq ?? "?",
          }),
        ),
      );
    }
    if (first?.reason && first?.kind !== "rewrite") {
      container.append(message(first.reason, "muted"));
    }
  }

  if (saved > 0) {
    container.append(message(t("verifier.saved", { count: saved }), "muted"));
  }
  if (storeError) {
    container.append(
      message(
        t("verifier.storeError", { error: storeError?.message || String(storeError) }),
        "muted",
      ),
    );
  }

  const list = document.createElement("div");
  list.className = "verify-agents";
  for (const agent of result.agents) {
    const item = document.createElement("div");
    item.className = "verify-agent";
    const did = document.createElement("span");
    did.className = "mono";
    did.textContent = agent.did || t("common.noData");
    const verdict = document.createElement("span");
    verdict.className = agent.ok ? "verdict-ok" : "verdict-bad";
    verdict.textContent = agent.ok ? t("verifier.agentOk") : t("verifier.agentBad");
    const detail = document.createElement("span");
    detail.className = "muted";
    detail.textContent = t("verifier.entries", { count: agent.entries ?? 0 });
    item.append(did, verdict, detail);
    list.append(item);
  }
  container.append(list);
}

async function renderLastSeen() {
  const container = byId("last-seen");
  if (!container) return;
  let seen = [];
  try {
    seen = await getAllSeen();
  } catch (error) {
    container.replaceChildren(
      message(t("verifier.storeError", { error: error?.message || String(error) }), "muted"),
    );
    return;
  }
  if (!seen.length) {
    container.replaceChildren(message(t("verifier.lastSeenEmpty"), "muted"));
    return;
  }
  container.replaceChildren(...seen.map(renderSeenItem));
}

function renderSeenItem(record) {
  const item = document.createElement("div");
  item.className = "seen-item";

  const did = document.createElement("span");
  did.className = "seen-did";
  did.textContent = record.did;

  const head = document.createElement("span");
  head.className = "seen-head";
  head.textContent = `${t("verifier.head")}: ${record.head}`;

  const meta = document.createElement("p");
  meta.className = "seen-meta";
  const seenAt = new Date(record.seenAt);
  const stamp = Number.isNaN(seenAt.getTime())
    ? String(record.seenAt)
    : seenAt.toLocaleString(getLang() === "es" ? "es-GT" : "en-US", {
        dateStyle: "short",
        timeStyle: "medium",
      });
  meta.textContent = `${t("verifier.seq")} ${record.seq} · ${t("verifier.seenAt")} ${stamp}`;

  item.append(did, head, meta);
  return item;
}

async function resetSeen() {
  if (!window.confirm(t("verifier.resetConfirm"))) return;
  try {
    await clearSeenHeads();
    await renderLastSeen();
  } catch (error) {
    renderMessage(t("verifier.storeError", { error: error?.message || String(error) }), "error");
  }
}
