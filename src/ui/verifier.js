import "./styles.css";
import { getLang, initI18n, onLangChange, t } from "./i18n.js";
import { verificationLevel } from "./verification-level.js";
import {
  clearAll,
  getAllReceipts,
  getAllSeen,
  getLastSeenMap,
  saveHead,
  saveReceipts,
} from "./verifier-store.js";

const CORE_URL = `${location.origin}/rastro-core/index.js`;
const coreReady = import(/* @vite-ignore */ CORE_URL);

let core = null;
let loadedDocuments = [];
let lastDocuments = [];
let lastResult = null;
let lastStoreError = null;
let lastSavedAnchors = 0;

initI18n();
bindControls();
renderLastSeen();
renderCoverage(null);
coreReady
  .then((module) => {
    core = module;
  })
  .catch((error) => {
    renderMessage(t("verifier.storeError", { error: error?.message || String(error) }), "bad");
  });
onLangChange(() => {
  renderLastSeen();
  renderCoverage(lastResult);
  renderFileList();
  if (lastResult) renderResult(lastResult, lastStoreError, lastSavedAnchors);
});

function byId(id) {
  return document.getElementById(id);
}

function bindControls() {
  byId("verify-btn")?.addEventListener("click", runVerify);
  byId("clear-btn")?.addEventListener("click", clearInput);
  byId("log-file")?.addEventListener("change", loadFiles);
  byId("reset-seen-btn")?.addEventListener("click", resetAll);
}

async function loadFiles(event) {
  const files = [...(event.target?.files || [])];
  if (!files.length) return;
  let added = 0;
  let failed = 0;
  for (const file of files) {
    try {
      const parsed = JSON.parse(await file.text());
      const documents = Array.isArray(parsed) ? parsed : [parsed];
      loadedDocuments.push(...documents);
      added += documents.length;
    } catch {
      failed += 1;
    }
  }
  const status = byId("file-status");
  status.textContent = failed
    ? t("verifier.parseError", { error: `${failed} file(s)` })
    : t("verifier.files", { count: loadedDocuments.length });
  status.dataset.state = failed ? "error" : "ok";
  event.target.value = "";
  renderFileList();
  return added;
}

function renderFileList() {
  const container = byId("file-list");
  if (!container) return;
  container.replaceChildren();
  container.hidden = !loadedDocuments.length;
  loadedDocuments.forEach((document, index) => {
    const item = document.createElement("div");
    item.className = "file-item";
    const label = document.createElement("span");
    label.className = "file-item-label";
    label.textContent = describeDocument(document);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "copy-btn";
    remove.textContent = t("verifier.remove");
    remove.addEventListener("click", () => {
      loadedDocuments.splice(index, 1);
      renderFileList();
    });
    item.append(label, remove);
    container.append(item);
  });
}

function describeDocument(document) {
  if (document?.format === "rastro-log-v1") {
    const first = document.agents?.[0];
    return `${document.format} · ${short(first?.did || "—")}`;
  }
  if (document?.format === "rastro-receipt-v1") {
    return `${document.format} · ${short(document.issuer?.did || "—")}`;
  }
  return t("verifier.invalidDoc");
}

async function runVerify() {
  const input = byId("log-input");
  const text = input.value.trim();
  let pasted = [];
  if (text) {
    try {
      const parsed = JSON.parse(text);
      pasted = Array.isArray(parsed) ? parsed : [parsed];
    } catch (error) {
      renderMessage(t("verifier.parseError", { error: error?.message || String(error) }), "bad");
      return;
    }
  }
  const documents = [...loadedDocuments, ...pasted];
  lastDocuments = documents;
  if (!documents.length) {
    renderMessage(t("verifier.empty"), "muted");
    return;
  }

  const module = core || (await coreReady);
  let lastSeen = new Map();
  let anchors = [];
  let storeError = null;
  try {
    lastSeen = await getLastSeenMap();
  } catch (error) {
    storeError = error;
  }
  try {
    anchors = await getAllReceipts();
  } catch (error) {
    storeError = error;
  }

  const result = await module.verifyDocuments(documents, { lastSeen, anchors });

  let saved = 0;
  if (result.ok) {
    try {
      for (const update of result.logs.flatMap((log) => log.headUpdates || [])) {
        await saveHead(update);
      }
    } catch (error) {
      storeError = error;
    }
  }
  const goodReceipts = result.receipts
    .filter((entry) => entry.ok && entry.independentAnchor && entry.id && entry.receipt)
    .map((entry) => ({ id: entry.id, receipt: entry.receipt, independentAnchor: true }));
  if (goodReceipts.length) {
    try {
      await saveReceipts(goodReceipts);
      saved = goodReceipts.length;
    } catch (error) {
      storeError = error;
    }
  }

  lastResult = result;
  lastStoreError = storeError;
  lastSavedAnchors = saved;
  renderResult(result, storeError, saved);
  await renderLastSeen();
  renderCoverage(result);
}

function renderMessage(text, state = "") {
  const container = byId("verify-result");
  container.replaceChildren(message(text, "muted"));
  if (state) container.dataset.state = state;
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
    const totalAgents = result.logs.reduce((total, log) => total + log.agents.length, 0);
    const totalEntries = result.logs.reduce(
      (total, log) => total + log.agents.reduce((sum, agent) => sum + agent.entries, 0),
      0,
    );
    const title = document.createElement("p");
    const strong = document.createElement("strong");
    strong.textContent = t("verifier.valid", { agents: totalAgents, entries: totalEntries });
    title.append(strong);
    container.append(title);
    container.append(
      message(
        `${t("verifier.receipts")}: ${result.receipts.filter((entry) => entry.ok).length}`,
        "muted",
      ),
    );
    const strength = verificationLevel(result);
    if (strength.level === "strong") {
      container.append(message(t("verifier.strong"), "verify-strength"));
      const seq = Math.max(...strength.crossWitnesses.values());
      container.append(message(t("verifier.strongLimit", { seq }), "muted"));
    } else {
      container.append(message(t("verifier.bounded"), "verify-strength"));
      container.append(message(t("verifier.internalLimit"), "muted"));
    }
  } else {
    const first = result.firstBreak;
    const title = document.createElement("p");
    const strong = document.createElement("strong");
    strong.textContent = t("verifier.invalid", { reason: t(`verifier.reason.${first?.code || first?.kind || "format"}`) });
    title.append(strong);
    container.append(title);

    if (first?.kind === "witness") {
      container.append(message(t("verifier.witnessBreak"), "verify-rewrite"));
      container.append(
        message(
          `witness ${short(first.witness || "—")} (${first.witnessOrigin || "—"}) · receipt ${short(first.receiptId || "—")} · seq ${first.seq ?? "?"}`,
          "muted",
        ),
      );
    } else if (first?.kind === "rewrite") {
      container.append(message(t("verifier.rewriteReason"), "verify-rewrite"));
      container.append(
        message(
          t("verifier.breakAt", { index: first.index ?? "?", did: short(first.did || "—"), seq: first.seq ?? "?" }),
          "muted",
        ),
      );
    } else if (first?.did) {
      container.append(
        message(
          t("verifier.breakAt", {
            index: first.index ?? "?",
            did: short(first.did),
            seq: first.seq ?? "?",
          }),
        ),
      );
    }
  }

  if (saved > 0) {
    container.append(message(t("verifier.anchorsSaved", { count: saved }), "muted"));
  }
  if (storeError) {
    container.append(
      message(
        t("verifier.storeError", { error: storeError?.message || String(storeError) }),
        "muted",
      ),
    );
  }

  const logs = document.createElement("div");
  logs.className = "verify-agents";
  for (const log of result.logs) {
    for (const agent of log.agents) {
      logs.append(renderLogAgent(agent));
    }
  }
  for (const receipt of result.receipts) {
    logs.append(renderReceipt(receipt));
  }
  container.append(logs);
  container.append(renderEntryTables(lastDocuments));
}

function renderEntryTables(documents) {
  const fragment = document.createDocumentFragment();
  for (const log of documents || []) {
    if (log?.format !== "rastro-log-v1" || !Array.isArray(log.agents)) continue;
    for (const agent of log.agents) {
      const entries = Array.isArray(agent.entries) ? agent.entries : [];
      if (!entries.length) continue;
      const heading = document.createElement("h3");
      heading.className = "subhead";
      const title = document.createElement("span");
      title.textContent = t("verifier.entriesTitle", { did: short(agent.did || "—") });
      heading.append(title, copyButton(agent.did || "", t("verifier.did")));
      fragment.append(heading);

      const wrapper = document.createElement("div");
      wrapper.className = "table-wrap";
      wrapper.tabIndex = 0;
      wrapper.setAttribute("role", "region");
      wrapper.setAttribute("aria-label", t("verifier.entriesTitle", { did: agent.did || "" }));

      const table = document.createElement("table");
      table.className = "entries-narrow entries-table";
      const thead = document.createElement("thead");
      const header = document.createElement("tr");
      for (const key of ["ledger.col.seq", "ledger.col.what", "ledger.col.hash"]) {
        const th = document.createElement("th");
        th.scope = "col";
        th.textContent = t(key);
        header.append(th);
      }
      thead.append(header);
      const tbody = document.createElement("tbody");
      for (const entry of entries.slice(-12)) {
        const row = document.createElement("tr");
        row.append(textCell(String(entry.seq ?? ""), t("ledger.col.seq")));
        row.append(textCell(String(entry.what || ""), t("ledger.col.what")));
        row.append(hashCell(entry.hash));
        tbody.append(row);
      }
      table.append(thead, tbody);
      wrapper.append(table);
      fragment.append(wrapper);
    }
  }
  return fragment;
}

function textCell(value, label = "") {
  const cell = document.createElement("td");
  if (label) cell.dataset.label = label;
  cell.textContent = value;
  return cell;
}

function hashCell(value) {
  const cell = document.createElement("td");
  cell.className = "mono hash";
  cell.dataset.label = t("ledger.col.hash");
  const line = document.createElement("span");
  line.className = "hash-line";
  const text = document.createElement("span");
  text.textContent = shortHash(value);
  text.title = value || "";
  line.append(text, copyButton(value || "", t("ledger.copyHash")));
  cell.append(line);
  return cell;
}

function renderLogAgent(agent) {
  const item = document.createElement("div");
  item.className = "verify-agent";
  const did = document.createElement("span");
  did.className = "mono";
  const text = document.createElement("span");
  text.textContent = short(agent.did || t("common.noData"));
  text.title = agent.did || "";
  did.append(text, copyButton(agent.did || "", t("verifier.did")));
  const verdict = document.createElement("span");
  verdict.className = agent.ok ? "verdict-ok" : "verdict-bad";
  verdict.textContent = agent.ok ? t("verifier.agentOk") : t("verifier.agentBad");
  const detail = document.createElement("span");
  detail.className = "muted";
  detail.textContent = t("verifier.entries", { count: agent.entries ?? 0 });
  item.append(did, verdict, detail);
  return item;
}

function renderReceipt(receiptResult) {
  const item = document.createElement("div");
  item.className = "verify-agent verify-receipt";
  const issuer = document.createElement("span");
  issuer.className = "mono";
  const text = document.createElement("span");
  text.textContent = `receipt ${short(receiptResult.id || "—")} · ${short(receiptResult.issuer?.did || "—")}`;
  text.title = `${receiptResult.id || ""}\n${receiptResult.issuer?.did || ""}`;
  issuer.append(text);
  if (receiptResult.id) issuer.append(copyButton(receiptResult.id, "receipt id"));
  const verdict = document.createElement("span");
  verdict.className = receiptResult.ok ? "verdict-ok" : "verdict-bad";
  verdict.textContent = receiptResult.ok ? t("verifier.agentOk") : t("verifier.agentBad");
  const detail = document.createElement("span");
  detail.className = "muted";
  if (receiptResult.error) detail.textContent = receiptResult.error;
  else {
    const checks = receiptResult.checks || {};
    detail.textContent = `${t("verifier.issuerHead")}: ${checks.issuerHead === null ? "—" : checks.issuerHead ? "ok" : "bad"} · ${t("verifier.seenHead")}: ${checks.seenHead === null ? "—" : checks.seenHead ? "ok" : "bad"}`;
  }
  item.append(issuer, verdict, detail);
  return item;
}

function renderCoverage(result) {
  const container = byId("coverage");
  if (!container) return;
  container.replaceChildren();
  const coverage = result ? verificationLevel(result).coverage : [];
  if (!coverage.length) {
    container.append(message(t("witness.noCoverage"), "muted"));
    return;
  }
  for (const item of coverage) {
    const line = document.createElement("div");
    line.className = "coverage-item";
    const did = document.createElement("span");
    did.className = "mono";
    const text = document.createElement("span");
    text.textContent = short(item.did);
    text.title = item.did;
    did.append(text, copyButton(item.did, t("verifier.did")));
    const detail = document.createElement("span");
    detail.className = "muted";
    const level = item.crossOriginTo >= 0
      ? t("verifier.coverageCross", { seq: item.crossOriginTo })
      : item.protectedTo >= 0 ? t("verifier.coverageLocal") : t("verifier.coverageNoReceipt");
    const coverageText = item.protectedTo >= 0
      ? t("verifier.coverageLine", { did: short(item.did), seq: item.protectedTo })
      : t("verifier.coverageNone", { did: short(item.did) });
    detail.textContent = `${coverageText} · ${level}`;
    line.append(did, detail);
    container.append(line);
  }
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
  const didText = document.createElement("span");
  didText.textContent = short(record.did);
  didText.title = record.did;
  did.append(didText, copyButton(record.did, t("verifier.did")));

  const head = document.createElement("span");
  head.className = "seen-head";
  const headText = document.createElement("span");
  headText.textContent = `${t("verifier.head")}: ${short(record.head)}`;
  headText.title = record.head;
  head.append(headText, copyButton(record.head, t("verifier.head")));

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

function short(value) {
  const text = String(value || "");
  if (!text) return "—";
  if (text.length <= 28) return text;
  return `${text.slice(0, 14)}…${text.slice(-8)}`;
}

function shortHash(value) {
  const text = String(value || "");
  if (!text) return "—";
  if (text.length <= 20) return text;
  return `${text.slice(0, 8)}…${text.slice(-6)}`;
}

function clearInput() {
  byId("log-input").value = "";
  byId("log-file").value = "";
  byId("file-status").textContent = "";
  delete byId("file-status").dataset.state;
  loadedDocuments = [];
  renderFileList();
  lastResult = null;
  lastStoreError = null;
  lastSavedAnchors = 0;
  renderMessage(t("verifier.empty"), "muted");
  renderCoverage(null);
}

async function resetAll() {
  if (!window.confirm(t("verifier.resetConfirm"))) return;
  try {
    await clearAll();
    lastResult = null;
    lastStoreError = null;
    lastSavedAnchors = 0;
    await renderLastSeen();
    renderCoverage(null);
    renderMessage(t("verifier.empty"), "muted");
  } catch (error) {
    renderMessage(t("verifier.storeError", { error: error?.message || String(error) }), "bad");
  }
}
