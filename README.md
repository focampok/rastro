# Rastro

**Trazabilidad verificable para decisiones de agentes.** Sitio agéntico para el
[Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/), conforme a la
[*Minimum Viable Specification for a Worldwide Agentic Web*](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md),
MVP Profile **0.3** (18 nov 2026).

Rastro registra qué decidió un agente, con qué permiso, qué referencia de dato usó y por
qué. Cada entrada se firma (Ed25519) y se enlaza al hash de la anterior. Un verificador
recalcula la cadena y detecta alteraciones, incluidas reescrituras completas. Todo corre
en el navegador: sin backend propio, sin blockchain y sin servicios de terceros
obligatorios.

> **Datos simulados.** La bitácora y el archivo del segundo origen son datos de
> demostración etiquetados como simulados. No se despliega, publica, inscribe ni contacta
> a nadie sin el OK explícito de Francisco.

---

## Español

### Qué incluye este hito (P0 1–6)

- **Sitio conforme:** `agent-manifest.json`, red Neuro SAN resuelta en JSON (sin includes)
  de 2 agentes, `links.json`, CORS en artefactos públicos y el runtime de la spec
  vendorizado **sin parchear**.
- **Registrador automático:** se suscribe al `TraceBus` del runtime después de `boot()` y
  registra las decisiones sin depender de que el modelo llame una herramienta.
- **Bitácora firmada:** una cadena por agente, JSON canónico RFC 8785, SHA-256, Ed25519 y
  `did:key` generado en el navegador. Persistencia en IndexedDB.
- **Exportación autocontenida:** entradas + llaves públicas + hash cabeza. Nunca incluye
  llaves privadas ni la clave BYOK.
- **Verificador:** pegar o subir un archivo `rastro-log-v1`; verde/rojo y la primera
  entrada que rompe. Guarda el último hash cabeza visto por `did:key` para detectar una
  reescritura completa.
- **Demo de alteración en vivo:** altera una entrada guardada; exporta y verifica: el
  verificador la señala. Restauración incluida.
- **Segundo origen:** un sitio par en `:5174` con su propia red de 2 agentes. Rastro puede
  cargar esa red y la interacción queda en su bitácora (`remote_fetch`, `consent`).
- **ES/EN** con toggle y preferencia guardada.
- **Extensión `x-rastro`** en el manifiesto: declara `bitacora: true` y
  `format: rastro-log-v1`, sin llave pública ni hash cabeza (el sitio es estático y no
  puede actualizarlos).
- **Hooks para el prompt 2:** `wrapExecute` (control de permisos, ítem 8) y
  `onPeerInteraction` (recibos entre pares, ítem 7) existen y están conectados, sin
  implementarlos todavía.

### Arranque local

Requiere Node.js 22 o superior.

```bash
npm install
```

En dos terminales:

```bash
npm run dev          # origen Rastro: http://localhost:5173
npm run dev:partner  # origen par:   http://localhost:5174
```

Abre <http://localhost:5173/>. El verificador está en
<http://localhost:5173/verifier.html>.

La inferencia por defecto es `browser://mock`: no necesitas clave. El panel **⚙ AI model
settings** del runtime permite configurar tu propia clave (BYOK); Rastro no la registra.

### Uso de la demo

1. Escribe en el chat. Cada turno produce entradas firmadas en la bitácora.
2. **Cargar red del par** contacta `http://localhost:5174/partner_archive` y registra la
   interacción en la bitácora de Rastro. Necesita `npm run dev:partner`.
3. **Exportar bitácora** descarga un `rastro-log-v1.json`.
4. **Alterar una entrada (simulación)** cambia una entrada guardada sin recalcular su
   firma. Exporta y verifica: debe salir en rojo y señalar la entrada. **Restaurar**
   devuelve la bitácora a un estado válido.
5. En el verificador, pega o sube el archivo. La primera verificación guarda los heads;
   una segunda verificación detecta una reescritura completa.

### Pruebas y build

```bash
npm test             # 33 pruebas: JCS, did:key, cadena, firmas, alteración, reescritura
npm run build        # sitio principal en dist/
npm run build:partner
npm run preview      # sirve dist/ en :5173
npm run preview:partner
```

### Estructura

```
index.html                 # demo principal + bitácora en vivo
verifier.html              # verificador
src/rastro/                # núcleo: canonical, id, chain, store, logger, export, verify
src/ui/                    # interfaz, estilos e i18n
public/                    # manifiesto, red, links, site-actions, bridge, runtime intacto
partner/                   # segundo origen (manifest, red, runtime intacto, página)
tests/                     # vectores conocidos y conformidad de las redes
```

### Formato de la bitácora

Cada entrada:

```json
{
  "did": "did:key:z...",
  "seq": 0,
  "timestamp": "2026-12-07T00:00:00.000Z",
  "what": "tool website_get_ledger_state start",
  "permission": "origin=localhost:5173; kind=tool; toolKind=website",
  "dataRef": "sha256:<hash del evento redactado>",
  "why": "not provided by trace",
  "prev": "<64 ceros en el génesis>",
  "hash": "<SHA-256 del JSON canónico sin hash ni signature>",
  "signature": "<Ed25519 en hex>"
}
```

El export:

```json
{
  "format": "rastro-log-v1",
  "exportedAt": "<ISO-8601>",
  "agents": [
    { "did": "did:key:z...", "publicKey": "<hex>", "head": "<sha-256>", "entries": [] }
  ]
}
```

`dataRef` es un hash: la bitácora no guarda prompts, resultados crudos, datos privados ni
claves. Si la traza no aporta un motivo, `why` lo dice explícitamente.

### Conformidad y versiones

- Spec: **MVP Profile 0.3** (18 nov 2026). Sin cambios respecto a 0.2 según el mantenedor.
- Repo de la spec al implementar: `HEAD` `e648b7e` (el prompt esperaba `e342997`). El
  runtime oficial cambió (conexión Otari, Trusted Types, UI, etc.); se releyó y se adaptó.
- Runtime: copia **byte-idéntica** de `skills/agentify-website/runtime/` (nsDeploy
  `53a787c` + ediciones oficiales), con `LICENSE.txt`. No se modificó ningún archivo.
- Dos orígenes locales con CORS (`:5173`, `:5174`); `_headers` para hosting estático.

### Seguridad y privacidad

- La llave privada Ed25519 se guarda solo en IndexedDB y nunca se exporta, registra ni
  muestra.
- La clave BYOK vive en el panel del runtime; el registrador nunca la persiste ni la
  escribe en la bitácora.
- Los eventos se redactan antes de hashear: se eliminan campos con nombre de credencial.
- **No se dice «inmutable».** Rastro ofrece trazabilidad **a prueba de alteraciones**: la
  alteración se detecta, no se impide.
- Licencia Apache-2.0. Conserva el aviso del runtime.

### Limitaciones de este hito

- Ítems 7 (recibos firmados entre pares) y 8 (guardia de permisos que bloquea acciones):
  solo hooks. El bridge de acciones de Rastro no comparte acciones.
- La UI del runtime vendorizado está en inglés; el shell de Rastro es bilingüe.
- Sin landing con scroll, sin reporte regulatorio P1, sin `.well-known` de descubrimiento
  (opcional en la spec), sin despliegue público y sin video.
- El repositorio remoto es **privado** hasta que Francisco decida publicarlo.

---

## English

### What this milestone includes (P0 1–6)

- **Conformant site:** `agent-manifest.json`, a resolved Neuro SAN JSON network (no
  includes) with 2 agents, `links.json`, CORS on public artifacts, and the spec runtime
  vendored **unmodified**.
- **Automatic registrar:** subscribes to the runtime's `TraceBus` after `boot()` and
  records decisions without relying on the model to call a tool.
- **Signed ledger:** one chain per agent, RFC 8785 canonical JSON, SHA-256, Ed25519 and a
  browser-generated `did:key`. Persisted in IndexedDB.
- **Self-contained export:** entries + public keys + head hash. It never includes private
  keys or the visitor's BYOK key.
- **Verifier:** paste or upload a `rastro-log-v1` file; green/red and the first broken
  entry. It stores the last head seen per `did:key` to detect a complete rewrite.
- **Live tamper demo:** alters a stored entry; export and verify: the verifier flags it.
  Restore is included.
- **Second origin:** a partner site on `:5174` with its own 2-agent network. Rastro can
  load that network, and the interaction is recorded in Rastro's ledger (`remote_fetch`,
  `consent`).
- **ES/EN** toggle with a saved preference.
- **`x-rastro` manifest extension:** declares `bitacora: true` and
  `format: rastro-log-v1`, with no public key or head hash (a static site cannot keep them
  current).
- **Hooks for prompt 2:** `wrapExecute` (permission guard, item 8) and
  `onPeerInteraction` (peer receipts, item 7) exist and are wired, not implemented.

### Local setup

Requires Node.js 22 or newer.

```bash
npm install
```

In two terminals:

```bash
npm run dev          # Rastro origin: http://localhost:5173
npm run dev:partner  # partner origin: http://localhost:5174
```

Open <http://localhost:5173/>. The verifier is at <http://localhost:5173/verifier.html>.

Default inference is `browser://mock`: no key needed. The runtime's **⚙ AI model settings**
panel supports BYOK; Rastro never records the key.

### Demo walkthrough

1. Chat with the agent. Every turn produces signed ledger entries.
2. **Load partner network** contacts `http://localhost:5174/partner_archive` and records
   the interaction in Rastro's ledger. Start `npm run dev:partner`.
3. **Export ledger** downloads a `rastro-log-v1.json` file.
4. **Alter one entry (simulation)** changes a stored entry without recomputing its
   signature. Export and verify: it must be red and name the entry. **Restore** returns the
   ledger to a valid state.
5. In the verifier, paste or upload the file. The first verification stores the heads; a
   later one detects a complete rewrite.

### Tests and build

```bash
npm test             # 33 tests: JCS, did:key, chain, signatures, tamper, rewrite
npm run build        # main site in dist/
npm run build:partner
npm run preview      # serve dist/ on :5173
npm run preview:partner
```

### Conformance and versions

- Spec: **MVP Profile 0.3** (18 Nov 2026). Unchanged from 0.2 in technical terms.
- Spec repo at implementation time: `HEAD` `e648b7e` (the prompt expected `e342997`).
  The official runtime changed (Otari sign-in, Trusted Types, UI, etc.); it was re-read and
  the site adapted.
- Runtime: **byte-identical** copy of `skills/agentify-website/runtime/` (nsDeploy
  `53a787c` + official edits) with `LICENSE.txt`. No runtime file was modified.
- Two local origins with CORS (`:5173`, `:5174`); `_headers` for static hosting.

### Security and privacy

- The Ed25519 private key is stored only in IndexedDB and is never exported, logged or
  rendered.
- The BYOK key lives in the runtime's settings panel; the registrar never persists it or
  writes it to the ledger.
- Events are redacted before hashing: credential-named fields are removed.
- **Never "immutable".** Rastro provides **tamper-evident** traceability: alteration is
  detected, not prevented.
- Apache-2.0. The runtime notice is preserved.

### Known limitations

- Items 7 (signed peer receipts) and 8 (permission guard that blocks actions): hooks only.
  Rastro's action bridge shares no actions.
- The vendored runtime UI is English; Rastro's shell is bilingual.
- No scroll landing page, no P1 regulatory report, no optional `.well-known` discovery, no
  public deployment and no video.
- The remote repository is **private** until Francisco decides to publish it.

---

## Licencia y atribución / License and attribution

Apache License 2.0. Ver `LICENSE`.

El runtime en `public/runtime/` y `partner/public/runtime/` es una copia de
[nsDeploy](https://github.com/cognizant-ai-lab/nsdeploy) (`53a787c`) con las ediciones
oficiales de [agentic-web](https://github.com/cognizant-ai-labs/agentic-web). Conserva su
`LICENSE.txt`. / The runtime is a copy of nsDeploy with the official agentic-web edits; its
`LICENSE.txt` is preserved.
