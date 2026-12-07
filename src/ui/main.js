import "./styles.css";
import { getLang, initI18n, onLangChange, t } from "../rastro/i18n.js";
import { initLedger } from "../rastro/logger.js";
import {
  downloadLedger,
  getLedgerState,
  restoreLedger,
  tamperInfo,
  tamperLedger,
} from "../rastro/export.js";
import * as store from "../rastro/store.js";

const PARTNER_URL = "http://localhost:5174/partner_archive";
const MAX_ROWS = 40;

let engine = null;
let logger = null;
let renderTimer = null;

window.__rastro = { getLedgerState, exportLedger: downloadLedger };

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

function scheduleRender() {
  clearTimeout(renderTimer);
  renderTimer = setTimeout(() => {
    renderLedger();
  }, 120);
}

async function start() {
  setStatus(byId("boot-status"), t("chat.booting"));
  try {
    // The runtime is vendored in public/ and must stay byte-identical, so it is
    // loaded by URL at runtime instead of being bundled by Vite.
    const runtimeUrl = `${location.origin}/runtime/index.js`;
    const { boot } = await import(/* @vite-ignore */ runtimeUrl);
    const booted = await boot("#agent-app", {
      originUrl: new URL("./", location.href).href,
      sandboxWorkerUrl: "/runtime/sandbox-worker.js",
    });
    engine = booted.engine;
    setStatus(byId("boot-status"), t("chat.ready"), "ok");

    logger = await initLedger({
      trace: booted.trace,
      engine,
      onAppend: scheduleRender,
      onStatus: (status) => {
        if (status.code === "ready") return;
        if (status.code === "no-ed25519") {
          setStatus(byId("ledger-status"), t("ledger.noEd25519"), "error");
          disableLedgerActions();
          return;
        }
        if (status.error) {
          setStatus(byId("ledger-status"), t("ledger.loggerError", { error: status.error }), "error");
        }
      },
    });
    if (!logger) disableLedgerActions();
  } catch (error) {
    console.error("Rastro: runtime boot failed", error);
    setStatus(
      byId("boot-status"),
      t("chat.error", { error: error?.message || String(error) }),
      "error",
    );
  }
  await renderAll();
}

function bindControls() {
  byId("export-btn")?.addEventListener("click", async () => {
    try {
      await downloadLedger();
      setStatus(byId("ledger-status"), t("ledger.exported"), "ok");
    } catch (error) {
      setStatus(byId("ledger-status"), String(error?.message || error), "error");
    }
  });

  byId("peer-btn")?.addEventListener("click", loadPartner);
  byId("tamper-btn")?.addEventListener("click", tamperDemo);
  byId("restore-btn")?.addEventListener("click", restoreDemo);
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
}

async function tamperDemo() {
  if (!window.confirm(t("ledger.tamperConfirm"))) return;
  const result = await tamperLedger();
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
  const restored = await restoreLedger();
  setStatus(
    byId("ledger-status"),
    restored ? t("ledger.restoreOk") : t("ledger.tamperEmpty"),
    restored ? "ok" : "error",
  );
  await renderAll();
}

async function renderAll() {
  await renderLedger();
  await updateTamperState();
}

function disableLedgerActions() {
  if (byId("tamper-btn")) byId("tamper-btn").disabled = true;
  if (byId("peer-btn")) byId("peer-btn").disabled = true;
}

async function updateTamperState() {
  let info = null;
  try {
    info = await tamperInfo();
  } catch {
    info = null;
  }
  const banner = byId("tamper-banner");
  const restoreButton = byId("restore-btn");
  const tamperButton = byId("tamper-btn");
  if (banner) banner.hidden = !info;
  if (restoreButton) restoreButton.hidden = !info;
  if (tamperButton) tamperButton.disabled = Boolean(info) || !logger;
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
  if (!container) return;

  let agents = [];
  try {
    agents = await store.getAllAgents();
  } catch (error) {
    container.replaceChildren(message(t("ledger.loggerError", { error: error?.message || String(error) })));
    return;
  }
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
}

function renderAgent(agent, entries) {
  const block = document.createElement("section");
  block.className = "agent-block";

  const head = document.createElement("div");
  head.className = "agent-head";
  const name = document.createElement("h3");
  name.textContent = agent.agent;
  const tag = document.createElement("span");
  tag.className = "tag";
  tag.textContent = t("ledger.entries") + `: ${entries.length}`;
  head.append(name, tag);

  const meta = document.createElement("dl");
  meta.className = "agent-meta";
  meta.append(metaRow(t("ledger.did"), agent.did));
  meta.append(metaRow(t("ledger.head"), agent.head || t("common.noData")));

  block.append(head, meta);

  if (!entries.length) {
    block.append(message(t("ledger.empty")));
    return block;
  }

  const visible = entries.slice(-MAX_ROWS).reverse();
  const wrapper = document.createElement("div");
  wrapper.className = "table-wrap";

  const table = document.createElement("table");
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
  ]) {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = t(key);
    headerRow.append(th);
  }
  thead.append(headerRow);

  const tbody = document.createElement("tbody");
  for (const entry of visible) {
    const row = document.createElement("tr");
    row.append(cell(String(entry.seq)));
    row.append(cell(formatTime(entry.timestamp)));
    row.append(cell(entry.what));
    row.append(cell(entry.permission));
    row.append(cell(short(entry.dataRef), "mono hash", entry.dataRef));
    row.append(
      cell(entry.why === "not provided by trace" ? t("ledger.whyMissing") : entry.why),
    );
    row.append(cell(short(entry.hash), "mono hash", entry.hash));
    tbody.append(row);
  }
  table.append(thead, tbody);
  wrapper.append(table);
  block.append(wrapper);

  if (entries.length > MAX_ROWS) {
    block.append(message(t("ledger.showing", { shown: MAX_ROWS, total: entries.length }), "status"));
  }
  return block;
}

function metaRow(label, value) {
  const wrapper = document.createElement("div");
  const term = document.createElement("dt");
  term.textContent = label;
  const description = document.createElement("dd");
  description.textContent = value;
  wrapper.append(term, description);
  return wrapper;
}

function cell(text, className = "", title = "") {
  const element = document.createElement("td");
  if (className) element.className = className;
  element.textContent = text;
  if (title) element.title = title;
  return element;
}

function short(value) {
  const text = String(value || "");
  if (!text) return t("common.noData");
  if (text.length <= 24) return text;
  return `${text.slice(0, 12)}…${text.slice(-8)}`;
}

function formatTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  try {
    return date.toLocaleString(getLang() === "es" ? "es-GT" : "en-US", {
      dateStyle: "short",
      timeStyle: "medium",
    });
  } catch {
    return date.toISOString();
  }
}
