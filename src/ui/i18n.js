// Bilingual copy (ES/EN) and a small DOM applier.
// Copy rules: say "trazabilidad verificable" / "a prueba de alteraciones";
// never "inmutable". No web3 jargon.

const STRINGS = {
  es: {
    "meta.title": "Rastro — trazabilidad verificable para decisiones de agentes",
    "nav.verifier": "Verificador",
    "nav.ledger": "Bitácora",
    "nav.how": "Cómo funciona",
    "lang.switchToEn": "Cambiar a inglés",
    "lang.switchToEs": "Cambiar a español",

    "hero.eyebrow": "Open Agentic Web Challenge · demostración",
    "hero.title": "Trazabilidad verificable para decisiones de agentes",
    "hero.lead":
      "Rastro registra qué decidió un agente, con qué permiso, qué referencia de dato usó y por qué. Cada entrada se firma y se enlaza a la anterior; el verificador detecta cualquier alteración. Todo vive en tu navegador.",
    "hero.ctaChat": "Probar el agente",
    "hero.ctaVerify": "Abrir el verificador",
    "hero.badge1": "Sin servidor propio",
    "hero.badge2": "Firmas Ed25519",
    "hero.badge3": "A prueba de alteraciones",

    "chat.title": "Agente de Rastro",
    "chat.note":
      "La inferencia por defecto es un mock local: no necesita clave. El panel ⚙ del runtime permite configurar tu propia clave (BYOK); Rastro nunca la registra.",
    "chat.booting": "Cargando el runtime…",
    "chat.ready": "Runtime cargado. El registrador está escuchando la traza.",
    "chat.error": "No se pudo cargar el runtime: {error}",

    "ledger.title": "Bitácora en vivo",
    "ledger.count": "{entries} entradas · {agents} agentes",
    "ledger.note":
      "Una cadena por agente. Los datos de demostración están etiquetados como simulados. La llave privada nunca sale del navegador.",
    "ledger.empty": "Todavía no hay entradas. Usa el chat o las acciones de demostración.",
    "ledger.agent": "Agente",
    "ledger.did": "did:key",
    "ledger.head": "Hash cabeza",
    "ledger.entries": "Entradas",
    "ledger.col.seq": "#",
    "ledger.col.time": "Hora",
    "ledger.col.what": "Qué",
    "ledger.col.permission": "Permiso",
    "ledger.col.dataRef": "Ref. de dato",
    "ledger.col.why": "Por qué",
    "ledger.col.hash": "Hash",
    "ledger.whyMissing": "no consta en la traza",
    "ledger.export": "Exportar bitácora",
    "ledger.peer": "Cargar red del par",
    "ledger.peerConfirm":
      "Esto contactará http://localhost:5174 y cargará su red simulada. La interacción quedará en la bitácora. ¿Continuar?",
    "ledger.peerOk": "Red del par cargada. La interacción quedó registrada.",
    "ledger.peerError":
      "No se pudo cargar la red del par: {error}. ¿Está corriendo npm run dev:partner?",
    "ledger.tamper": "Alterar una entrada (simulación)",
    "ledger.tamperConfirm":
      "Esto altera una entrada guardada sin recalcular su firma. Sirve para demostrar que el verificador la detecta. ¿Continuar?",
    "ledger.tamperOk": "Entrada alterada. Exporta la bitácora y verifícala: debe salir en rojo.",
    "ledger.tamperAlready": "Ya hay una entrada alterada. Restáurala antes de repetir la demo.",
    "ledger.tamperEmpty": "No hay entradas para alterar. Usa el chat primero.",
    "ledger.restore": "Restaurar entrada",
    "ledger.restoreOk": "Entrada restaurada. La bitácora vuelve a verificar.",
    "ledger.tamperActive": "Hay una alteración de demostración activa.",
    "ledger.exported": "Bitácora exportada.",
    "ledger.noEd25519":
      "Tu navegador no expone Ed25519 en WebCrypto. El registro y la firma están deshabilitados; no se añadió ninguna librería externa.",
    "ledger.loggerError": "Error del registrador: {error}",
    "ledger.showing": "Mostrando {shown} de {total} entradas.",
    "ledger.privateNote":
      "La llave privada no es extraíble y se guarda solo en IndexedDB. Si había una identidad de demostración extraíble, se regenera y su cadena anterior se descarta. Borrar los datos del sitio borra la bitácora y el verificador.",

    "how.title": "Cómo funciona",
    "how.step1.title": "Observa",
    "how.step1.text":
      "El registrador se suscribe al canal de trazas del runtime después de boot(). No depende de que el modelo llame una herramienta.",
    "how.step2.title": "Sella",
    "how.step2.text":
      "Cada decisión se convierte en una entrada con JSON canónico (RFC 8785), hash SHA-256 y firma Ed25519. Se enlaza al hash anterior.",
    "how.step3.title": "Verifica",
    "how.step3.text":
      "El verificador recalcula la cadena y las firmas. Si ya vio ese did:key, compara el hash cabeza para detectar una reescritura completa.",
    "how.step4.title": "Demuestra",
    "how.step4.text":
      "Altera una entrada y observa cómo el verificador señala exactamente dónde se rompe.",

    "footer.note":
      "Rastro · Open Agentic Web Challenge. Datos simulados. Runtime de nsDeploy/agentic-web (Apache-2.0).",
    "footer.spec": "Spec",
    "footer.repo": "Repositorio",

    "verifier.title": "Verificador de bitácoras",
    "verifier.lead":
      "Pega o sube un archivo rastro-log-v1. Se comprueban el JSON canónico, la cadena, las firmas y el hash cabeza visto por última vez.",
    "verifier.inputLabel": "Bitácora JSON",
    "verifier.file": "Subir archivo",
    "verifier.verify": "Verificar",
    "verifier.clear": "Limpiar",
    "verifier.result": "Resultado",
    "verifier.empty": "Pega una bitácora y pulsa Verificar.",
    "verifier.valid": "Válida: {agents} agentes y {entries} entradas verificadas.",
    "verifier.internalLimit":
      "Internamente válida: la cadena y las firmas cuadran. Un verde sin el recibo del otro origen no descubre una reescritura re-firmada. Lo posterior al último recibo no tiene testigo.",
    "verifier.entriesTitle": "Entradas de {did}",
    "verifier.invalid": "Inválida: {reason}",
    "verifier.breakAt": "Primera rotura: entrada {index} del agente {did} (seq {seq}).",
    "verifier.rewrite":
      "Reescritura detectada: el hash cabeza de {did} no coincide con el último visto y el anterior no aparece en la cadena.",
    "verifier.head": "Hash cabeza",
    "verifier.lastSeen": "Últimos heads vistos",
    "verifier.lastSeenEmpty": "Este verificador todavía no ha guardado ningún head.",
    "verifier.saved": "Se guardaron {count} heads nuevos.",
    "verifier.reset": "Olvidar heads guardados",
    "verifier.resetConfirm":
      "Esto borra la memoria local del verificador. Después no podrá detectar reescrituras anteriores. ¿Continuar?",
    "verifier.parseError": "No se pudo leer el JSON: {error}",
    "verifier.agentOk": "Válida",
    "verifier.agentBad": "Rota",
    "verifier.entries": "{count} entradas",
    "verifier.back": "Volver a Rastro",
    "verifier.fileLoaded": "Archivo cargado.",
    "verifier.storeError": "No se pudo usar el almacenamiento del verificador: {error}",

    "common.simulated": "simulado",
    "common.noData": "—",
    "common.skip": "Saltar al contenido",
    "nav.principal": "Principal",
    "verifier.agentsTitle": "Agentes",
    "verifier.seenAt": "Visto",
    "verifier.did": "did:key",
    "verifier.seq": "Seq",

    "ledger.copy": "Copiar",
    "ledger.copied": "Copiado",
    "ledger.copyDid": "Copiar did:key completo",
    "ledger.copyHash": "Copiar hash completo",
    "ledger.scrollHint":
      "El texto de las columnas se ajusta. Si no cabe, desliza horizontalmente. Los hashes y did:key se muestran abreviados; Copiar entrega el valor completo.",

    "witness.title": "Recibos entre pares",
    "witness.note": "Un recibo firmado prueba que un origen declaró un hash cabeza en un momento dado. No prueba que el contenido sea cierto, no protege lo posterior al último recibo y no resiste la confabulación de ambos lados ni el borrado del almacenamiento. Un par sin el módulo de Rastro no puede firmar.",
    "witness.waiting": "Después de una interacción con un par, aquí podrás intercambiar recibos firmados.",
    "witness.button": "Intercambiar recibos con {host}",
    "witness.pending": "Intercambio pendiente…",
    "witness.exchanged": "Recibos intercambiados. Rastro guardó el recibo de {host} como ancla.",
    "witness.unavailable": "El par no ofrece la acción de testigo. La interacción queda registrada de forma unilateral (witness: none).",
    "witness.failed": "El intercambio falló: {error}",
    "witness.retry": "el intento anterior falló; puedes reintentar",
    "witness.blocked": "El guardia bloqueó el intercambio: {rule} — {reason}",
    "witness.error": "No se pudo verificar el recibo del par: {error}",
    "witness.none": "witness: none",
    "witness.coverage": "Protegido hasta seq {seq} para {did}.",
    "witness.noCoverage": "Todavía no hay cobertura de testigo.",
    "witness.rewrite": "Reescribir la bitácora de A (simulación)",
    "witness.rewriteConfirm": "Esto reemplaza una entrada, recalcula hashes, re-firma toda la cadena con la llave real y borra los recibos locales de A. El recibo que B guarda es lo que delata la reescritura. ¿Continuar?",
    "witness.rewriteDone": "Bitácora de A reescrita. Exporta A sola (verde) y A + B (rojo).",
    "witness.rewriteNeedsRestore": "Restaura la demo de alteración antes de reescribir.",
    "witness.rewriteAlready": "Ya hay una reescritura activa. Restáurala antes de repetir.",
    "witness.restoreRewrite": "Restaurar reescritura",
    "witness.restoreRewriteDone": "Reescritura restaurada. La bitácora y los recibos vuelven a verificar.",
    "witness.receipts": "Recibos emitidos: {issued} · guardados: {held}",

    "guard.title": "Guardia de permisos",
    "guard.note": "La política pública decide antes de ejecutar. Un deny gana; sin coincidencia, deny. Si la política no carga, todo se deniega.",
    "guard.policy": "Política cargada · sha256:{hash}",
    "guard.policyOff": "Política no disponible: deny-all ({error})",
    "guard.inactive": "Guardia inactiva: {reason}. Las acciones están deshabilitadas.",
    "guard.testRead": "Probar lectura local permitida",
    "guard.testWrite": "Probar escritura local permitida",
    "guard.testPartnerWrite": "Probar escritura al par (denegada)",
    "guard.testPurge": "Probar purge (denegada)",
    "guard.last": "Últimas decisiones",
    "guard.empty": "Todavía no hay decisiones del guardia.",
    "guard.result": "Resultado: {status} · regla {rule} · {reason}",
    "guard.resultStatus": "Resultado: {status}",
    "guard.rule": "regla",
    "guard.unavailable": "La acción no está disponible. Carga primero la red del par.",
    "guard.needsPartner": "Carga la red del par para probar esta acción.",
    "guard.blocked": "bloqueada",
    "guard.allowed": "permitida",
    "guard.confirmYes": "confirm: sí",
    "guard.confirmNo": "confirm: no",
    "guard.loading": "Cargando la política…",

    "verifier.multiHint": "Puedes pegar un objeto, un arreglo de documentos, o subir varios archivos.",
    "verifier.files": "Archivos cargados: {count}",
    "verifier.remove": "Quitar",
    "verifier.receipts": "Recibos",
    "verifier.witnessBreak": "Reescritura detectada por el testigo.",
    "verifier.coverage": "Cobertura",
    "verifier.coverageLine": "{did}: protegido hasta seq {seq}",
    "verifier.coverageNone": "{did}: sin cobertura de testigo",
    "verifier.anchorsSaved": "Se guardaron {count} recibos como anclas.",
    "verifier.invalidDoc": "Documento no soportado: se esperaba rastro-log-v1 o rastro-receipt-v1.",
    "verifier.rewriteReason": "La cadena actual no contiene el head visto ni el head declarado por el testigo.",
  },
  en: {
    "meta.title": "Rastro — verifiable traceability for agent decisions",
    "nav.verifier": "Verifier",
    "nav.ledger": "Ledger",
    "nav.how": "How it works",
    "lang.switchToEn": "Switch to English",
    "lang.switchToEs": "Switch to Spanish",

    "hero.eyebrow": "Open Agentic Web Challenge · demo",
    "hero.title": "Verifiable traceability for agent decisions",
    "hero.lead":
      "Rastro records what an agent decided, under which permission, which data reference it used and why. Every entry is signed and linked to the previous one; the verifier detects any alteration. Everything runs in your browser.",
    "hero.ctaChat": "Try the agent",
    "hero.ctaVerify": "Open the verifier",
    "hero.badge1": "No own server",
    "hero.badge2": "Ed25519 signatures",
    "hero.badge3": "Tamper-evident",

    "chat.title": "Rastro agent",
    "chat.note":
      "The default inference is a local mock: no key needed. The runtime's ⚙ panel lets you configure your own key (BYOK); Rastro never records it.",
    "chat.booting": "Loading the runtime…",
    "chat.ready": "Runtime loaded. The registrar is listening to the trace.",
    "chat.error": "The runtime could not load: {error}",

    "ledger.title": "Live ledger",
    "ledger.count": "{entries} entries · {agents} agents",
    "ledger.note":
      "One chain per agent. Demonstration data is labelled simulated. The private key never leaves the browser.",
    "ledger.empty": "No entries yet. Use the chat or the demonstration actions.",
    "ledger.agent": "Agent",
    "ledger.did": "did:key",
    "ledger.head": "Head hash",
    "ledger.entries": "Entries",
    "ledger.col.seq": "#",
    "ledger.col.time": "Time",
    "ledger.col.what": "What",
    "ledger.col.permission": "Permission",
    "ledger.col.dataRef": "Data ref.",
    "ledger.col.why": "Why",
    "ledger.col.hash": "Hash",
    "ledger.whyMissing": "not provided by trace",
    "ledger.export": "Export ledger",
    "ledger.peer": "Load partner network",
    "ledger.peerConfirm":
      "This will contact http://localhost:5174 and load its simulated network. The interaction will be recorded in the ledger. Continue?",
    "ledger.peerOk": "Partner network loaded. The interaction was recorded.",
    "ledger.peerError":
      "The partner network could not be loaded: {error}. Is npm run dev:partner running?",
    "ledger.tamper": "Alter one entry (simulation)",
    "ledger.tamperConfirm":
      "This alters a stored entry without recomputing its signature. It demonstrates that the verifier detects it. Continue?",
    "ledger.tamperOk": "Entry altered. Export the ledger and verify it: it must come out red.",
    "ledger.tamperAlready": "An entry is already altered. Restore it before repeating the demo.",
    "ledger.tamperEmpty": "There are no entries to alter. Use the chat first.",
    "ledger.restore": "Restore entry",
    "ledger.restoreOk": "Entry restored. The ledger verifies again.",
    "ledger.tamperActive": "A demonstration alteration is active.",
    "ledger.exported": "Ledger exported.",
    "ledger.noEd25519":
      "Your browser does not expose Ed25519 in WebCrypto. Recording and signing are disabled; no external library was added.",
    "ledger.loggerError": "Registrar error: {error}",
    "ledger.showing": "Showing {shown} of {total} entries.",
    "ledger.privateNote":
      "The private key is non-extractable and is stored only in IndexedDB. An older extractable demo identity is regenerated and its previous chain is dropped. Clearing this site's data clears both the ledger and the verifier.",

    "how.title": "How it works",
    "how.step1.title": "Observe",
    "how.step1.text":
      "The registrar subscribes to the runtime's trace channel after boot(). It does not depend on the model calling a tool.",
    "how.step2.title": "Seal",
    "how.step2.text":
      "Each decision becomes an entry with canonical JSON (RFC 8785), a SHA-256 hash and an Ed25519 signature. It links to the previous hash.",
    "how.step3.title": "Verify",
    "how.step3.text":
      "The verifier recomputes the chain and the signatures. If it has seen that did:key before, it compares the head hash to detect a complete rewrite.",
    "how.step4.title": "Demonstrate",
    "how.step4.text":
      "Alter one entry and watch the verifier point to exactly where the chain breaks.",

    "footer.note":
      "Rastro · Open Agentic Web Challenge. Simulated data. Runtime by nsDeploy/agentic-web (Apache-2.0).",
    "footer.spec": "Spec",
    "footer.repo": "Repository",

    "verifier.title": "Ledger verifier",
    "verifier.lead":
      "Paste or upload a rastro-log-v1 file. Canonical JSON, the chain, the signatures and the last seen head are checked.",
    "verifier.inputLabel": "JSON ledger",
    "verifier.file": "Upload file",
    "verifier.verify": "Verify",
    "verifier.clear": "Clear",
    "verifier.result": "Result",
    "verifier.empty": "Paste a ledger and press Verify.",
    "verifier.valid": "Valid: {agents} agents and {entries} entries verified.",
    "verifier.internalLimit":
      "Internally valid: the chain and the signatures match. A green result without the other origin's receipt does not expose a re-signed rewrite. Entries after the last receipt have no witness.",
    "verifier.entriesTitle": "Entries for {did}",
    "verifier.invalid": "Invalid: {reason}",
    "verifier.breakAt": "First break: entry {index} of agent {did} (seq {seq}).",
    "verifier.rewrite":
      "Rewrite detected: the head hash of {did} differs from the last one seen, and the previous head is not in the chain.",
    "verifier.head": "Head hash",
    "verifier.lastSeen": "Last seen heads",
    "verifier.lastSeenEmpty": "This verifier has not stored any head yet.",
    "verifier.saved": "Saved {count} new heads.",
    "verifier.reset": "Forget stored heads",
    "verifier.resetConfirm":
      "This clears the verifier's local memory. It will no longer detect earlier rewrites. Continue?",
    "verifier.parseError": "The JSON could not be read: {error}",
    "verifier.agentOk": "Valid",
    "verifier.agentBad": "Broken",
    "verifier.entries": "{count} entries",
    "verifier.back": "Back to Rastro",
    "verifier.fileLoaded": "File loaded.",
    "verifier.storeError": "The verifier storage could not be used: {error}",

    "common.simulated": "simulated",
    "common.noData": "—",
    "common.skip": "Skip to content",
    "nav.principal": "Main",
    "verifier.agentsTitle": "Agents",
    "verifier.seenAt": "Seen",
    "verifier.did": "did:key",
    "verifier.seq": "Seq",

    "ledger.copy": "Copy",
    "ledger.copied": "Copied",
    "ledger.copyDid": "Copy full did:key",
    "ledger.copyHash": "Copy full hash",
    "ledger.scrollHint":
      "Column text wraps. Scroll horizontally if it still does not fit. Hashes and did:key values are shortened; Copy gives the full value.",

    "witness.title": "Peer receipts",
    "witness.note": "A signed receipt proves that an origin declared a head hash at a given moment. It does not prove the content is true, it does not protect entries after the last receipt, and it does not resist both sides colluding or storage deletion. A partner without the Rastro module cannot sign.",
    "witness.waiting": "After an interaction with a partner, you can exchange signed receipts here.",
    "witness.button": "Exchange receipts with {host}",
    "witness.pending": "Exchange pending…",
    "witness.exchanged": "Receipts exchanged. Rastro stored {host}'s receipt as an anchor.",
    "witness.unavailable": "The partner does not offer the witness action. The interaction is recorded unilaterally (witness: none).",
    "witness.failed": "The exchange failed: {error}",
    "witness.retry": "the previous attempt failed; you can retry",
    "witness.blocked": "The guard blocked the exchange: {rule} — {reason}",
    "witness.error": "The partner receipt could not be verified: {error}",
    "witness.none": "witness: none",
    "witness.coverage": "Protected through seq {seq} for {did}.",
    "witness.noCoverage": "No witness coverage yet.",
    "witness.rewrite": "Rewrite A's ledger (simulation)",
    "witness.rewriteConfirm": "This replaces one entry, recomputes hashes, re-signs the whole chain with the real key and drops A's local receipts. The receipt B holds is what exposes the rewrite. Continue?",
    "witness.rewriteDone": "A's ledger rewritten. Export A alone (green) and A + B (red).",
    "witness.rewriteNeedsRestore": "Restore the tamper demo before rewriting.",
    "witness.rewriteAlready": "A rewrite is already active. Restore it before repeating.",
    "witness.restoreRewrite": "Restore rewrite",
    "witness.restoreRewriteDone": "Rewrite restored. The ledger and receipts verify again.",
    "witness.receipts": "Issued receipts: {issued} · held: {held}",

    "guard.title": "Permission guard",
    "guard.note": "The public policy decides before execution. A deny wins; no match means deny. If the policy does not load, everything is denied.",
    "guard.policy": "Policy loaded · sha256:{hash}",
    "guard.policyOff": "Policy unavailable: deny-all ({error})",
    "guard.inactive": "Guard inactive: {reason}. Actions are disabled.",
    "guard.testRead": "Test allowed local read",
    "guard.testWrite": "Test allowed local write",
    "guard.testPartnerWrite": "Test partner write (denied)",
    "guard.testPurge": "Test purge (denied)",
    "guard.last": "Latest decisions",
    "guard.empty": "No guard decisions yet.",
    "guard.result": "Result: {status} · rule {rule} · {reason}",
    "guard.resultStatus": "Result: {status}",
    "guard.rule": "rule",
    "guard.unavailable": "The action is not available. Load the partner network first.",
    "guard.needsPartner": "Load the partner network to test this action.",
    "guard.blocked": "blocked",
    "guard.allowed": "allowed",
    "guard.confirmYes": "confirm: yes",
    "guard.confirmNo": "confirm: no",
    "guard.loading": "Loading the policy…",

    "verifier.multiHint": "Paste one object or an array of documents, or upload several files.",
    "verifier.files": "Loaded files: {count}",
    "verifier.remove": "Remove",
    "verifier.receipts": "Receipts",
    "verifier.witnessBreak": "Rewrite detected by the witness.",
    "verifier.coverage": "Coverage",
    "verifier.coverageLine": "{did}: protected through seq {seq}",
    "verifier.coverageNone": "{did}: no witness coverage",
    "verifier.anchorsSaved": "Saved {count} receipts as anchors.",
    "verifier.invalidDoc": "Unsupported document: expected rastro-log-v1 or rastro-receipt-v1.",
    "verifier.rewriteReason": "The current chain does not contain the seen head or the head declared by the witness.",
  },
};

let currentLanguage = "es";

function readStoredLanguage() {
  try {
    const stored = localStorage.getItem("rastro-lang");
    if (stored === "es" || stored === "en") return stored;
  } catch {
    // Storage can be unavailable in private mode.
  }
  try {
    return navigator.language?.toLowerCase().startsWith("es") ? "es" : "en";
  } catch {
    return "es";
  }
}

/**
 * Translate a key, interpolating {placeholders}.
 *
 * @param {string} key Message key.
 * @param {object} [values] Interpolation values.
 * @returns {string} Localized text.
 */
export function t(key, values = {}) {
  const table = STRINGS[currentLanguage] || STRINGS.es;
  const text = table[key] ?? STRINGS.es[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (match, name) =>
    Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]) : match,
  );
}

/** Current language code. */
export function getLang() {
  return currentLanguage;
}

function applyAttributes(root) {
  root.querySelectorAll("[data-i18n]").forEach((element) => {
    element.textContent = t(element.dataset.i18n);
  });
  root.querySelectorAll("[data-i18n-placeholder]").forEach((element) => {
    element.setAttribute("placeholder", t(element.dataset.i18nPlaceholder));
  });
  root.querySelectorAll("[data-i18n-aria-label]").forEach((element) => {
    element.setAttribute("aria-label", t(element.dataset.i18nAriaLabel));
  });
  root.querySelectorAll("[data-i18n-title]").forEach((element) => {
    element.setAttribute("title", t(element.dataset.i18nTitle));
  });
  if (document.title && document.documentElement.dataset.i18nTitle) {
    document.title = t(document.documentElement.dataset.i18nTitle);
  }
  const toggle = document.getElementById("lang-toggle");
  if (toggle) {
    toggle.textContent = currentLanguage === "es" ? "EN" : "ES";
    toggle.setAttribute(
      "aria-label",
      currentLanguage === "es" ? t("lang.switchToEn") : t("lang.switchToEs"),
    );
  }
}

/** Apply translations to the current document. */
export function applyI18n() {
  document.documentElement.lang = currentLanguage;
  applyAttributes(document);
}

/**
 * Change language, persist it and notify listeners.
 *
 * @param {"es"|"en"} language New language.
 */
export function setLang(language) {
  currentLanguage = language === "en" ? "en" : "es";
  try {
    localStorage.setItem("rastro-lang", currentLanguage);
  } catch {
    // Ignore storage failures.
  }
  applyI18n();
  window.dispatchEvent(new CustomEvent("rastro:lang", { detail: currentLanguage }));
}

/** Initialize the language from storage/browser and apply translations. */
export function initI18n() {
  currentLanguage = readStoredLanguage();
  applyI18n();
  document.getElementById("lang-toggle")?.addEventListener("click", () => {
    setLang(currentLanguage === "es" ? "en" : "es");
  });
}

/**
 * Run a callback whenever the language changes.
 *
 * @param {Function} callback Receives the new language.
 */
export function onLangChange(callback) {
  window.addEventListener("rastro:lang", () => callback(currentLanguage));
}
