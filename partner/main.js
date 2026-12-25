import "./styles.css";

const STRINGS = {
  es: {
    "partner.brand": "Archivo Par",
    "partner.eyebrow": "Segundo origen · red par",
    "partner.title": "Archivo Par (simulado)",
    "partner.lead":
      "Este origen publica su propio manifiesto, su red resuelta y su copia intacta del runtime. También ejecuta su propio registrador, guarda su bitácora en este origen y expone un puente para intercambiar recibos firmados con Rastro.",
    "partner.back": "Volver a Rastro",
    "partner.chat": "Agente del archivo",
    "partner.simulated": "simulado",
    "partner.loading": "Cargando la red simulada…",
    "partner.loaded": "Red simulada cargada. Datos de demostración.",
    "partner.error": "No se pudo cargar la red simulada: {error}",
    "partner.ledger": "Bitácora del par",
    "partner.ledgerNote":
      "Este registrador usa su propio IndexedDB en {host} y sus propias llaves did:key. Los recibos que recibe de Rastro quedan aquí como ancla.",
    "partner.export": "Exportar bitácora B",
    "partner.refresh": "Actualizar",
    "partner.count": "{entries} entradas · {agents} agentes",
    "partner.entries": "Entradas",
    "partner.empty": "Todavía no hay entradas en este origen.",
    "partner.witness": "Recibos: {issued} emitidos · {held} guardados",
    "partner.exported": "Bitácora del par exportada.",
    "partner.guard": "Guardia: {status} · política {hash}",
    "partner.guardOff": "Guardia inactiva ({reason})",
    "partner.guardActive": "activa",
    "partner.guardDenyAll": "denegar todo",
    "partner.footNote":
      "Todos los datos son simulados. No hay backend propio ni servicios de terceros.",
    "partner.col.seq": "#",
    "partner.col.time": "Hora",
    "partner.col.what": "Qué",
    "partner.col.hash": "Hash",
    "partner.copy": "Copiar",
    "partner.copied": "Copiado",
    "partner.copyFailed": "No se pudo copiar; valor seleccionado",
    "partner.scrollHint":
      "El texto se ajusta. Desliza horizontalmente si no cabe. did:key y hashes van abreviados; Copiar entrega el valor completo.",
  },
  en: {
    "partner.brand": "Partner Archive",
    "partner.eyebrow": "Second origin · partner network",
    "partner.title": "Simulated Partner Archive",
    "partner.lead":
      "This origin publishes its own manifest, resolved network and byte-identical runtime copy. It also runs its own registrar, keeps its ledger on this origin, and exposes a bridge to exchange signed receipts with Rastro.",
    "partner.back": "Back to Rastro",
    "partner.chat": "Archive agent",
    "partner.simulated": "simulated",
    "partner.loading": "Loading the simulated network…",
    "partner.loaded": "Simulated network loaded. Demonstration data.",
    "partner.error": "The simulated network could not load: {error}",
    "partner.ledger": "Partner ledger",
    "partner.ledgerNote":
      "This registrar uses its own IndexedDB on {host} and its own did:key identities. Receipts received from Rastro are stored here as anchors.",
    "partner.export": "Export ledger B",
    "partner.refresh": "Refresh",
    "partner.count": "{entries} entries · {agents} agents",
    "partner.entries": "Entries",
    "partner.empty": "There are no entries on this origin yet.",
    "partner.witness": "Receipts: {issued} issued · {held} held",
    "partner.exported": "Partner ledger exported.",
    "partner.guard": "Guard: {status} · policy {hash}",
    "partner.guardOff": "Guard inactive ({reason})",
    "partner.guardActive": "active",
    "partner.guardDenyAll": "deny all",
    "partner.footNote":
      "All data is simulated. No own backend and no third-party services.",
    "partner.col.seq": "#",
    "partner.col.time": "Time",
    "partner.col.what": "What",
    "partner.col.hash": "Hash",
    "partner.copy": "Copy",
    "partner.copied": "Copied",
    "partner.copyFailed": "Could not copy; value selected",
    "partner.scrollHint":
      "Text wraps. Scroll horizontally if it still does not fit. did:key and hashes are shortened; Copy gives the full value.",
  },
};

let lang = "es";
try {
  const stored = localStorage.getItem("rastro-partner-lang");
  if (stored === "es" || stored === "en") lang = stored;
  else lang = navigator.language?.toLowerCase().startsWith("es") ? "es" : "en";
} catch {
  lang = "es";
}

function t(key, values = {}) {
  const table = STRINGS[lang] || STRINGS.es;
  return (table[key] ?? STRINGS.es[key] ?? key).replace(/\{(\w+)\}/g, (match, name) =>
    Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]) : match,
  );
}

function ensureScrollHint() {
  if (document.querySelector(".scroll-hint")) return;
  const agents = document.getElementById("partner-agents");
  if (!agents) return;
  const hint = document.createElement("p");
  hint.className = "scroll-hint";
  hint.dataset.i18n = "partner.scrollHint";
  agents.insertAdjacentElement("afterend", hint);
}

function applyLanguage() {
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach((element) => {
    element.textContent = t(element.dataset.i18n, { host: window.location.host });
  });
  const toggle = document.getElementById("partner-lang");
  if (toggle) {
    toggle.textContent = lang === "es" ? "EN" : "ES";
    toggle.setAttribute(
      "aria-label",
      lang === "es" ? "Switch to English" : "Cambiar a español",
    );
  }
}

async function loadCore() {
  const coreUrl = `${location.origin}/rastro-core/index.js`;
  return import(/* @vite-ignore */ coreUrl);
}

async function loadRuntime() {
  const runtimeUrl = `${location.origin}/runtime/index.js`;
  return import(/* @vite-ignore */ runtimeUrl);
}

const statusElement = document.getElementById("partner-status");
const guardElement = document.getElementById("partner-guard");
const countElement = document.getElementById("partner-count");
const agentsElement = document.getElementById("partner-agents");
const witnessElement = document.getElementById("partner-witness");
const ledgerStatus = document.getElementById("partner-ledger-status");

let core = null;
let store = null;
let logger = null;
let guard = null;
let engine = null;
let renderTimer = null;

ensureScrollHint();
applyLanguage();
document.getElementById("partner-lang")?.addEventListener("click", () => {
  lang = lang === "es" ? "en" : "es";
  try {
    localStorage.setItem("rastro-partner-lang", lang);
  } catch {
    // ignore
  }
  applyLanguage();
  renderLedger();
  renderGuard();
});
document.getElementById("partner-export")?.addEventListener("click", async () => {
  try {
    await core.downloadLedger(store);
    setStatus(ledgerStatus, t("partner.exported"), "ok");
  } catch (error) {
    setStatus(ledgerStatus, String(error?.message || error), "error");
  }
});
document.getElementById("partner-refresh")?.addEventListener("click", renderLedger);

start();

async function start() {
  try {
    core = await loadCore();
    const { boot } = await loadRuntime();
    const booted = await boot("#agent-app", {
      originUrl: new URL("./", location.href).href,
      sandboxWorkerUrl: "/runtime/sandbox-worker.js",
    });
    engine = booted.engine;
    store = core.createIndexedDbStore();

    const manifest = await (await fetch("/agent-manifest.json", { cache: "no-store" })).json();
    const entry = manifest.networks[0];

    guard = await core.createGuardFromUrls({
      manifestUrl: "/agent-manifest.json",
      policyUrl: "/rastro-policy.json",
      siteOrigin: location.origin,
      store,
      network: entry.name,
      frontMan: entry.front_man,
      agentNames: [entry.front_man],
      getAgentForAction: (action) => logger?.agentForAction(action) || "unattributed",
    });
    guard.installEngine(booted.engine);

    logger = await core.initLedger({
      trace: booted.trace,
      engine,
      store,
      onAppend: scheduleRender,
      onStatus: (status) => {
        if (status.error) setStatus(ledgerStatus, status.error, "error");
      },
    });
    if (logger) {
      await logger.notePolicy(guard.status.policyHash);
    }

    window.__rastroPartner = {
      store,
      logger,
      guard,
      getLedgerState: () => core.getLedgerState(store),
      exportObject: () => core.exportLedger(store),
      exportLedger: () => core.downloadLedger(store),
    };

    setStatus(statusElement, t("partner.loaded"), "ok");
    renderGuard();
    await renderLedger();
    setInterval(renderLedger, 2500);
  } catch (error) {
    console.error("Partner runtime boot failed", error);
    setStatus(statusElement, t("partner.error", { error: error?.message || String(error) }), "error");
  }
}

function scheduleRender() {
  clearTimeout(renderTimer);
  renderTimer = setTimeout(renderLedger, 150);
}

function setStatus(element, text, state = "") {
  if (!element) return;
  element.textContent = text;
  if (state) element.dataset.state = state;
  else delete element.dataset.state;
}

function renderGuard() {
  if (!guardElement) return;
  if (!guard) {
    guardElement.textContent = "";
    return;
  }
  guardElement.textContent = guard.status.mode === "active"
    ? t("partner.guard", { status: t("partner.guardActive"), hash: guard.status.policyHash ? `${guard.status.policyHash.slice(0, 12)}…` : "—" })
    : guard.status.mode === "deny-all"
      ? t("partner.guard", { status: t("partner.guardDenyAll"), hash: guard.status.policyHash ? `${guard.status.policyHash.slice(0, 12)}…` : "—" })
      : t("partner.guardOff", { reason: guard.status.reason || "no policy" });
}

async function renderLedger() {
  if (!store || !agentsElement) return;
  let agents = [];
  let witness = [];
  try {
    agents = await store.getAllAgents();
    witness = await store.listWitness();
  } catch (error) {
    agentsElement.replaceChildren(message(String(error?.message || error)));
    return;
  }
  agents.sort((left, right) => String(left.agent).localeCompare(String(right.agent)));
  agentsElement.replaceChildren();
  let total = 0;
  for (const agent of agents) {
    let entries = [];
    try {
      entries = await store.getEntries(agent.did);
    } catch {
      entries = [];
    }
    total += entries.length;
    agentsElement.append(renderAgent(agent, entries));
  }
  if (!agents.length) agentsElement.append(message(t("partner.empty")));
  if (countElement) {
    countElement.textContent = agents.length
      ? t("partner.count", { entries: total, agents: agents.length })
      : "";
  }
  if (witnessElement) {
    witnessElement.textContent = t("partner.witness", {
      issued: witness.filter((record) => record.kind === "issued").length,
      held: witness.filter((record) => record.kind === "held").length,
    });
  }
}

function renderAgent(agent, entries) {
  const block = document.createElement("section");
  block.className = "partner-agent-block";
  const head = document.createElement("div");
  head.className = "partner-agent-head";
  const name = document.createElement("h3");
  name.textContent = agent.agent;
  const tag = document.createElement("span");
  tag.className = "tag";
  tag.textContent = `${t("partner.entries")}: ${entries.length}`;
  head.append(name, tag);
  block.append(head);

  const meta = document.createElement("div");
  meta.className = "partner-meta";
  meta.append(metaRow("did:key", agent.did));
  meta.append(metaRow("head", agent.head || "—"));
  block.append(meta);

  if (!entries.length) {
    block.append(message(t("partner.empty")));
    return block;
  }

  const wrapper = document.createElement("div");
  wrapper.className = "table-wrap";
  const table = document.createElement("table");
  const thead = document.createElement("thead");
  const header = document.createElement("tr");
  for (const key of ["partner.col.seq", "partner.col.time", "partner.col.what", "partner.col.hash"]) {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = t(key);
    header.append(th);
  }
  thead.append(header);
  const tbody = document.createElement("tbody");
  for (const entry of entries.slice(-15).reverse()) {
    const row = document.createElement("tr");
    row.append(cell(String(entry.seq)));
    row.append(cell(formatTime(entry.timestamp)));
    row.append(cell(entry.what));
    row.append(cell(short(entry.hash), "mono", entry.hash, true));
    tbody.append(row);
  }
  table.append(thead, tbody);
  wrapper.append(table);
  block.append(wrapper);
  return block;
}

function metaRow(label, value) {
  const row = document.createElement("div");
  const term = document.createElement("span");
  term.className = "partner-meta-label";
  term.textContent = label;
  const content = document.createElement("span");
  content.className = "partner-meta-value";
  content.textContent = short(value);
  content.title = value;
  const copy = copyButton(value);
  row.append(term, content, copy);
  return row;
}

function copyButton(value) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "copy-btn";
  button.textContent = t("partner.copy");
  button.addEventListener("click", async () => {
    if (await copyText(value)) {
      button.textContent = t("partner.copied");
      setTimeout(() => {
        button.textContent = t("partner.copy");
      }, 1200);
    } else {
      button.textContent = t("partner.copyFailed");
      const area = document.createElement("textarea");
      area.value = value;
      area.setAttribute("aria-label", t("partner.copyFailed"));
      area.style.width = "100%";
      document.body.append(area);
      area.focus();
      area.select();
    }
  });
  return button;
}

async function copyText(value) {
  try { await navigator.clipboard.writeText(value); return true; } catch {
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
    } catch { return false; }
  }
}

function cell(text, className = "", title = "", copyable = false) {
  const element = document.createElement("td");
  if (className) element.className = className;
  const line = document.createElement("span");
  line.className = "hash-line";
  const span = document.createElement("span");
  span.textContent = copyable ? short(text) : text;
  if (title) span.title = title;
  line.append(span);
  if (copyable) line.append(copyButton(title || text));
  element.append(line);
  return element;
}

function short(value) {
  const text = String(value || "");
  if (!text) return "—";
  if (text.length <= 28) return text;
  return `${text.slice(0, 14)}…${text.slice(-8)}`;
}

function formatTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  try {
    return date.toLocaleString(lang === "es" ? "es-GT" : "en-US", {
      dateStyle: "short",
      timeStyle: "medium",
    });
  } catch {
    return date.toISOString();
  }
}

function message(text) {
  const element = document.createElement("p");
  element.className = "empty";
  element.textContent = text;
  return element;
}
