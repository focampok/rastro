// End-to-end check for Rastro, hito 2.
//
// Raw Chrome DevTools Protocol, no dependencies. It starts both Vite dev
// servers (unless they are already up), launches headless Chrome with popups
// allowed, and drives the real UI:
//   - boot, policy load and the automatic registrar;
//   - a mock model turn that contacts the partner network;
//   - guard tests (allowed read/write, denied partner write, denied purge);
//   - the signed receipt exchange through the review dialog and the partner
//     action window;
//   - exports A and B, verifier green;
//   - a fully re-signed rewrite of A, verifier green alone and red with B.
//
// Run: npm run e2e
// This is not part of npm test. It needs Node 22+ and Google Chrome/Chromium.

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn, spawnSync } from "node:child_process";

const ROOT = new URL("../../", import.meta.url).pathname;
const ORIGIN_A = "http://localhost:5173";
const ORIGIN_B = "http://localhost:5174";
const CDP_PORT = 9333;
const children = [];
const sockets = [];
const cleanupDirectories = [];

function log(message) {
  process.stdout.write(`• ${message}\n`);
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForHttp(url, timeoutMs = 40000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, { cache: "no-store" });
      if (response.ok) return true;
    } catch {
      // not ready yet
    }
    await wait(500);
  }
  return false;
}

function startProcess(command, args, cwd) {
  const child = spawn(command, args, {
    cwd,
    detached: true,
    stdio: "ignore",
    env: process.env,
  });
  children.push(child);
  return child;
}

function stopChildren() {
  for (const child of children) {
    try {
      process.kill(-child.pid, "SIGTERM");
    } catch {
      try {
        child.kill("SIGTERM");
      } catch {
        // already gone
      }
    }
  }
}

function findChrome() {
  for (const candidate of ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"]) {
    const result = spawnSync("which", [candidate], { encoding: "utf8" });
    if (result.status === 0 && result.stdout.trim()) return result.stdout.trim();
  }
  return null;
}

async function cdpTargets() {
  const response = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
  return response.json();
}

async function connect(target) {
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  sockets.push(ws);
  let nextId = 0;
  const pending = new Map();
  const diagnostics = [];
  ws.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (message.method === "Runtime.exceptionThrown" || message.method === "Runtime.consoleAPICalled") {
      diagnostics.push(message.method === "Runtime.exceptionThrown" ? message.params.exceptionDetails.text : message.params.args?.map((arg) => arg.value || arg.description).join(" "));
      if (diagnostics.length > 20) diagnostics.shift();
    }
    if (message.id && pending.has(message.id)) {
      pending.get(message.id)(message);
      pending.delete(message.id);
    }
  });
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      const id = ++nextId;
      pending.set(id, resolve);
      ws.send(JSON.stringify({ id, method, params }));
    });
  const evaluate = async (expression, timeoutMs = 30000) => {
    const response = await Promise.race([
      send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }),
      new Promise((resolve) => setTimeout(() => resolve({ timeout: true }), timeoutMs)),
    ]);
    if (response.timeout) throw new Error(`CDP evaluation timed out: ${expression.slice(0, 120)}; browser diagnostics: ${diagnostics.join(" | ")}`);
    if (response.result?.exceptionDetails) {
      throw new Error(
        response.result.exceptionDetails.exception?.description ||
          response.result.exceptionDetails.text,
      );
    }
    return response.result?.result?.value;
  };
  await new Promise((resolve) => ws.addEventListener("open", resolve, { once: true }));
  await send("Runtime.enable");
  await send("Page.enable");
  return { ws, send, evaluate, target };
}

async function navigate(page, url, ms = 4000) {
  await page.send("Page.navigate", { url });
  await wait(ms);
}

async function clickDialogButton(page, text) {
  return page.evaluate(`(() => {
    const button = Array.from(document.querySelectorAll("dialog button"))
      .find((item) => item.textContent.includes(${JSON.stringify(text)}));
    if (!button) return false;
    button.click();
    return true;
  })()`);
}

async function verifyDocuments(page, documents) {
  const value = JSON.stringify(documents);
  await page.evaluate(`(() => {
    const area = document.getElementById("log-input");
    area.value = ${JSON.stringify(value)};
    document.getElementById("verify-btn").click();
    return true;
  })()`);
  await wait(2200);
  return page.evaluate(`JSON.stringify({
    state: document.getElementById("verify-result").dataset.state,
    text: document.getElementById("verify-result").innerText
  })`);
}

async function main() {
  log("starting servers");
  const upA = await waitForHttp(`${ORIGIN_A}/agent-manifest.json`, 1500);
  const upB = await waitForHttp(`${ORIGIN_B}/agent-manifest.json`, 1500);
  if (!upA) startProcess("npm", ["run", "dev"], ROOT);
  if (!upB) startProcess("npm", ["run", "dev:partner"], ROOT);
  assert(await waitForHttp(`${ORIGIN_A}/agent-manifest.json`), "Rastro dev server did not start");
  assert(await waitForHttp(`${ORIGIN_B}/agent-manifest.json`), "Partner dev server did not start");

  const chrome = findChrome();
  assert(chrome, "Google Chrome or Chromium is required for npm run e2e");
  const profile = mkdtempSync(join(tmpdir(), "rastro-e2e-"));
  cleanupDirectories.push(profile);
  log(`launching ${chrome}`);
  startProcess(
    chrome,
    [
      "--headless=new",
      "--no-sandbox",
      "--disable-gpu",
      "--disable-dev-shm-usage",
      "--disable-popup-blocking",
      `--remote-debugging-port=${CDP_PORT}`,
      `--user-data-dir=${profile}`,
      "about:blank",
    ],
    ROOT,
  );
  let list = [];
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      list = await cdpTargets();
      if (list.some((target) => target.type === "page")) break;
    } catch {
      // not ready
    }
    await wait(500);
  }
  assert(list.some((target) => target.type === "page"), "Chrome DevTools endpoint did not start");

  const mainPage = await connect(list.find((target) => target.type === "page"));
  await mainPage.send("Storage.clearDataForOrigin", {
    origin: ORIGIN_A,
    storageTypes: "indexeddb",
  });
  await mainPage.send("Storage.clearDataForOrigin", {
    origin: ORIGIN_B,
    storageTypes: "indexeddb",
  });

  log("booting Rastro");
  await navigate(mainPage, `${ORIGIN_A}/`, 7000);
  const boot = await mainPage.evaluate(`JSON.stringify({
    boot: document.getElementById("boot-status")?.textContent,
    guard: document.getElementById("guard-status")?.textContent,
    badge: document.getElementById("guard-badge")?.textContent,
    nsweb: !!window.__nsweb,
    rastro: !!window.__rastro
  })`);
  const bootState = JSON.parse(boot);
  assert(bootState.nsweb && bootState.rastro, "runtime or Rastro API did not load");
  assert(/activa|active/i.test(bootState.badge), `guard is not active: ${bootState.guard}`);

  log("running a mock turn");
  await mainPage.evaluate(`(async () => {
    window.__nsweb.engine.onConsent = async () => "allow";
    await window.__nsweb.engine.run("¿Qué es Rastro y cómo detecta una alteración?");
    return true;
  })()`, 60000);
  await wait(2500);
  const afterTurn = JSON.parse(
    await mainPage.evaluate(`JSON.stringify({
      ledger: document.getElementById("ledger-count")?.textContent,
      witness: document.getElementById("witness-status")?.textContent,
      witnessHidden: document.getElementById("witness-btn")?.hidden
    })`),
  );
  assert(!afterTurn.witnessHidden, "the witness button did not appear after a remote call");

  log("testing the guard");
  const guardChecks = [
    ["guard-read", /allowed|permitida/i, null],
    ["guard-write", /allowed|permitida/i, "allow-simulate-archive"],
    ["guard-purge", /blocked|bloqueada/i, "deny-purge"],
    ["guard-partner", /blocked|bloqueada/i, "deny-partner-writes"],
  ];
  for (const [id, pattern, rule] of guardChecks) {
    await mainPage.evaluate(`document.getElementById(${JSON.stringify(id)}).click()`);
    await wait(1200);
    const result = await mainPage.evaluate(
      `document.getElementById("guard-result").textContent`,
    );
    assert(pattern.test(result), `${id} produced an unexpected result: ${result}`);
    if (rule) assert(result.includes(rule), `${id} did not name ${rule}: ${result}`);
    if (id === "guard-purge" || id === "guard-partner") {
      assert(/confirm: no|confirm: no/i.test(result), `${id} called confirm despite a denial`);
    }
  }
  const decisions = await mainPage.evaluate(
    `document.getElementById("guard-decisions").innerText`,
  );
  assert(decisions.includes("action blocked release_record"), "missing blocked release_record entry");
  assert(decisions.includes("action blocked simulate_purge_ledger"), "missing blocked purge entry");

  log("testing audit failure fails closed");
  await mainPage.evaluate(`window.__rastro.store.__originalAddEntry = window.__rastro.store.addEntry.bind(window.__rastro.store); window.__rastro.store.addEntry = async () => { const error = new Error("simulated quota failure"); error.name = "QuotaExceededError"; throw error; }; document.getElementById("guard-write").click()`);
  await wait(1200);
  const auditFailure = await mainPage.evaluate(`document.getElementById("guard-result").textContent`);
  assert(auditFailure.includes("log-unavailable"), `write was not blocked when the audit store failed: ${auditFailure}`);
  await mainPage.evaluate(`window.__rastro.store.addEntry = window.__rastro.store.__originalAddEntry`);

  log("exchanging witness receipts");
  await mainPage.evaluate(`document.getElementById("witness-btn").click()`);
  await wait(1500);
  assert(await clickDialogButton(mainPage, "Confirm actions"), "review dialog did not appear");
  await wait(1500);
  assert(
    await mainPage.evaluate(`(() => {
      const button = document.querySelector(".ns-action-window [data-d=open]");
      if (!button) return false;
      button.click();
      return true;
    })()`),
    "the partner action-window card did not appear",
  );
  await wait(2500);
  list = await cdpTargets();
  const popupTarget = list.find(
    (target) => target.type === "page" && target.url.includes("5174") && target.url.includes("bridge"),
  );
  assert(popupTarget, "the partner action window did not open");
  const popup = await connect(popupTarget);
  await wait(1200);
  assert(await clickDialogButton(popup, "Confirm actions"), "partner bridge confirmation did not appear");
  await wait(3000);
  const witness = JSON.parse(
    await mainPage.evaluate(
      `(async () => JSON.stringify(await window.__rastro.getLedgerState()))()`,
    ),
  );
  assert(witness.witness.issued === 1 && witness.witness.held === 1, "receipts were not stored");

  log("exporting A and B");
  const a = JSON.parse(
    await mainPage.evaluate(`(async () => JSON.stringify(await window.__rastro.exportObject()))()`),
  );
  await navigate(mainPage, `${ORIGIN_B}/`, 7000);
  const partner = JSON.parse(
    await mainPage.evaluate(`JSON.stringify({
      api: !!window.__rastroPartner,
      mounted: !!document.querySelector("#agent-app .ns-app"),
      count: document.getElementById("partner-count")?.textContent
    })`),
  );
  assert(partner.api && partner.mounted, "the partner origin did not boot its own registrar");
  const b = JSON.parse(
    await mainPage.evaluate(
      `(async () => JSON.stringify(await window.__rastroPartner.exportObject()))()`,
    ),
  );
  assert(a.witness.issued.length === 1 && a.witness.held.length === 1, "A export lacks receipts");
  assert(b.witness.issued.length === 1 && b.witness.held.length === 1, "B export lacks receipts");

  log("verifying A alone and A+B");
  await navigate(mainPage, `${ORIGIN_A}/verifier.html`, 4000);
  const aResult = JSON.parse(await verifyDocuments(mainPage, [a]));
  assert(aResult.state === "ok", `A alone did not verify: ${aResult.text}`);
  assert(/internally valid \(no cross-origin witness\)|internamente válida \(sin testigo cruzado\)/i.test(aResult.text), `A alone did not show bounded verification: ${aResult.text}`);
  const abResult = JSON.parse(await verifyDocuments(mainPage, [a, b]));
  assert(abResult.state === "ok", `A+B did not verify: ${abResult.text}`);
  assert(/verified with cross-origin witness|verificada con testigo cruzado/i.test(abResult.text), `A+B did not show strong verification: ${abResult.text}`);

  log("rewriting A and checking the witness");
  await mainPage.evaluate(`window.confirm = () => true; document.getElementById("reset-seen-btn").click()`);
  await wait(800);
  await navigate(mainPage, `${ORIGIN_A}/`, 7000);
  await mainPage.evaluate(
    `window.confirm = () => true; document.getElementById("rewrite-btn").click()`,
  );
  await wait(2000);
  const a2 = JSON.parse(
    await mainPage.evaluate(`(async () => JSON.stringify(await window.__rastro.exportObject()))()`),
  );
  assert(a2.witness.none === true, "the rewrite did not drop A's local receipts");
  await navigate(mainPage, `${ORIGIN_A}/verifier.html`, 4000);
  await mainPage.evaluate(`window.confirm = () => true; document.getElementById("reset-seen-btn").click()`);
  await wait(800);
  const a2Result = JSON.parse(await verifyDocuments(mainPage, [a2]));
  assert(a2Result.state === "ok", `A2 alone should be internally valid: ${a2Result.text}`);
  assert(/internally valid \(no cross-origin witness\)|internamente válida \(sin testigo cruzado\)/i.test(a2Result.text), `A2 alone did not show bounded verification: ${a2Result.text}`);
  const a2bResult = JSON.parse(await verifyDocuments(mainPage, [a2, b]));
  assert(a2bResult.state === "bad", "A2+B should be red");
  assert(
    /witness|testigo/i.test(a2bResult.text) && a2bResult.text.includes("http://localhost:5174"),
    `A2+B did not name the partner witness: ${a2bResult.text}`,
  );

  log("testing inactive guard presentation");
  await navigate(mainPage, `${ORIGIN_A}/`, 7000);
  await mainPage.evaluate(`window.__rastro.guard.installEngine(window.__nsweb.engine); window.__nsweb.engine.actions.execute({}, async () => true, "invalid-plan")`);
  await mainPage.evaluate(`document.getElementById("guard-read").click()`);
  await wait(700);
  const inactive = JSON.parse(await mainPage.evaluate(`JSON.stringify({mode: window.__rastro.guard.status.mode, message: document.getElementById("guard-status").textContent, guardDisabled: document.getElementById("guard-read").disabled, witnessDisabled: document.getElementById("witness-btn").disabled})`));
  assert(inactive.mode === "inactive" && inactive.guardDisabled && inactive.witnessDisabled && /No action runs through the engine|No se ejecuta ninguna acción a través del motor/i.test(inactive.message), `inactive state did not match controls and copy: ${JSON.stringify(inactive)}`);

  log("PASS: boot, guard, receipts, exports, verifier and witness rewrite");
  log(
    JSON.stringify({
      entriesA: a.agents.reduce((total, agent) => total + agent.entries.length, 0),
      entriesB: b.agents.reduce((total, agent) => total + agent.entries.length, 0),
      receiptsA: a.witness.issued.length + a.witness.held.length,
      receiptsB: b.witness.issued.length + b.witness.held.length,
    }),
  );
}

try {
  await main();
} catch (error) {
  console.error(`\nFAIL: ${error?.stack || error}`);
  process.exitCode = 1;
} finally {
  for (const socket of sockets) {
    try {
      socket.close();
    } catch {
      // ignore
    }
  }
  stopChildren();
  for (const directory of cleanupDirectories) {
    try {
      rmSync(directory, { recursive: true, force: true });
    } catch {
      // ignore
    }
  }
}
