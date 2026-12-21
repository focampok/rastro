# Rastro

**Trazabilidad verificable para decisiones de agentes.** Sitio agéntico para el
[Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/), conforme a la
[*Minimum Viable Specification for a Worldwide Agentic Web*](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md),
MVP Profile **0.3** (18 nov 2026).

Rastro registra qué decidió un agente, con qué permiso, qué referencia de dato usó y por
qué. Cada entrada se firma (Ed25519) y se enlaza al hash de la anterior. Un verificador
recalcula la cadena y detecta alteraciones, incluidas reescrituras completas. Todo corre
en el navegador: sin backend propio y sin servicios de terceros obligatorios.

> **Datos simulados.** La bitácora, el archivo del segundo origen y las acciones de la
> guardia son datos de demostración etiquetados como simulados. No se despliega, publica,
> inscribe ni contacta a nadie sin el OK explícito de Francisco.

---

## Español

### Qué incluye (hito 2)

- **Sitio conforme:** `agent-manifest.json`, red resuelta en JSON de 2 agentes,
  `links.json`, CORS, descubrimiento `agent-mcp.json` y `.well-known/`, y el runtime de
  la spec vendorizado **sin parchear**.
- **Registrador automático** sobre el `TraceBus`, incluida la interacción real con el par
  (`remote_call`).
- **Bitácora firmada** por agente: JSON canónico RFC 8785, SHA-256, Ed25519 y `did:key`.
  La llave privada se genera **no extraíble**. Si una identidad de demostración antigua
  sigue siendo extraíble, se regenera y su cadena anterior se descarta.
- **Exportación** `rastro-log-v1` con llaves públicas y, de forma aditiva, los recibos
  `rastro-receipt-v1`. Nunca incluye la llave privada ni la clave BYOK.
- **Verificador** para uno o varios archivos. Verde o rojo, primera rotura, último head
  visto y cobertura de testigos. Una cadena re-firmada puede salir verde sola: es
  **internamente válida**. Con el recibo del otro origen, sale roja y nombra al testigo.
- **Dos orígenes.** El par (`:5174`) tiene su propio registrador, sus propios `did:key` y
  su propio IndexedDB. Su origen solo sirve archivos: no observa la ejecución, que ocurre
  en el navegador de quien llama.
- **Recibos entre pares** por la acción puente `rastro_witness` (efecto `write`). Cada
  lado guarda el recibo del otro y lo ancla en su cadena. Si el par no ofrece la acción,
  la interacción queda unilateral (`witness: none`).
- **Guardia de permisos** en dos capas (módulo del sitio y `engine.actions.execute`), con
  política pública de deny por defecto. `deny-partner-writes` y `deny-purge` bloquean y
  dejan una entrada firmada.
- **ES/EN** en el shell de Rastro. La UI del runtime vendorizado está solo en inglés y no
  se traduce, porque traducirlo exigiría parchear `runtime/`.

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
<http://localhost:5173/verifier.html>. El par está en <http://localhost:5174/>.

La inferencia por defecto es `browser://mock`: no necesitas clave. El panel **⚙ AI model
settings** del runtime (en inglés) permite configurar tu propia clave (BYOK). Rastro no
la registra, no la traza, no la persiste y no la exporta.

### Uso de la demo

1. Escribe en el chat. Pregunta por el archivo simulado para que el mock llame al par.
   Cada turno deja entradas firmadas. Tras un `remote_call` exitoso aparece
   **Intercambiar recibos con localhost:5174**.
2. Ese clic pasa por la guardia. El runtime abre la ventana del par y su confirmación.
   Los dos orígenes guardan el recibo del otro.
3. **Exportar bitácora** descarga A. En el par, **Exportar bitácora B** descarga B.
4. **Alterar una entrada (simulación)** cambia una entrada sin recalcular su firma. El
   verificador la señala. **Restaurar** devuelve un estado válido.
5. **Reescribir la bitácora de A (simulación)** reemplaza un `why`, recalcula hashes,
   re-firma con la llave real y reenlaza lo posterior. Hay respaldo y restauración.
   A sola sale verde (internamente válida). A junto con el export de B sale roja y nombra
   al testigo.
6. En **Guardia**, los botones de prueba usan `prepare` / `execute`. La escritura simulada
   hacia el par (`release_record`) y el purge simulado quedan bloqueados, con regla y
   motivo, y la entrada aparece en la bitácora.

El verificador y la bitácora viven en el almacenamiento del mismo sitio. Borrar los datos
del sitio borra ambos. El recibo guardado en el otro origen es lo que sigue delatando una
reescritura.

### Qué prueban los recibos, y qué no

Un recibo firmado prueba que un origen declaró un hash cabeza en un momento dado. No
prueba que el contenido de la interacción sea cierto. No protege lo posterior al último
recibo. No resiste la confabulación de ambos lados ni el borrado del almacenamiento. Un
par sin el módulo de Rastro no puede firmar.

### Cómo se usa la guardia

`public/rastro-policy.json` se carga una vez (`credentials: "omit"`, `cache: "no-store"`).
Su SHA-256 queda en la bitácora al arrancar. Si no carga, todo se deniega y la UI lo dice.
La decisión es pura: coinciden todas las reglas, un deny gana y, sin coincidencia, deny.
Antes de las reglas, el origen tiene que ser `http(s)` y estar en `allowed_peers` del
manifiesto publicado (o en modo `open` y fuera de `deny_origins`). Los orígenes que el
runtime añade después de un enlace elegido por el visitante se ignoran.

Si el gancho `engine.actions.execute` no está o el plan cambió de forma, la UI muestra
**Guardia inactiva** y deshabilita las acciones. No hay ejecución sin guardia.

### Pruebas y build

```bash
npm test             # Vitest, sin navegador: núcleo, recibos, guardia, canarios
npm run build        # sitio principal en dist/
npm run build:partner
npm run e2e          # Chrome headless por CDP; no forma parte de npm test
npm run preview
npm run preview:partner
```

`npm run e2e` arranca los dos servidores de desarrollo si no están arriba, abre Chrome
headless y recorre arranque, guardia, intercambio de recibos, exports y la reescritura
vista por el testigo. Hace falta Node 22+ y Google Chrome o Chromium.

### Estructura

```
index.html                 # demo, bitácora, testigos y guardia
verifier.html              # verificador
public/rastro-core/        # núcleo único (canónico, identidad, cadena, almacén, registrador, recibos, guardia)
public/rastro-policy.json  # política deny-by-default
public/runtime/            # runtime oficial, intacto
partner/                   # segundo origen, su registrador y su puente
scripts/e2e/               # prueba de Chrome headless
tests/                     # vectores, recibos, guardia y canarios
```

`partner/public/rastro-core/` es una copia generada (`npm run sync:core`) y no se versiona.

### Formato

Cada entrada: `did`, `seq`, `timestamp`, `what`, `permission`, `dataRef`, `why`, `prev`,
`hash`, `signature`. El export añade `witness: { format, issued, held }`. El recibo lleva
emisor, contraparte, hash de la interacción (nunca el texto), head, nonce, fecha y firma.

Los spans de un agente del par que corren en el navegador de quien llama se anotan
`peer:<host>` y `executed-in-caller-browser; not-signed-by-peer`. No se les atribuye una
firma que el par no hizo.

### Conformidad y versiones

- Spec: **MVP Profile 0.3** (18 nov 2026).
- Repo de la spec al cerrar el hito 2: `HEAD` `59efd72` (20 dic 2026). El prompt partía de
  `e648b7e`. El runtime se reemplazó entero desde ese `HEAD`; no se parcheó.
- Hash agregado del runtime: `4a96486855b6408e7c2fc7cb7b39f3f4ff065bea5fc33fe9640da8a3dc9a6a8f`.
- Issue upstream [#63](https://github.com/cognizant-ai-labs/agentic-web/issues/63) (política
  de pares) sigue abierto. [#32](https://github.com/cognizant-ai-labs/agentic-web/issues/32)
  (hooks oficiales) sigue abierto. El validador definitivo no está publicado; los
  provisionales son `build_network.mjs --check` y `check_partner.mjs`.
- Licencia Apache-2.0. El runtime conserva su `LICENSE.txt`.

### Seguridad

- La llave privada no es extraíble y no sale de IndexedDB.
- La clave BYOK vive solo en el panel del runtime.
- Se redactan nombres de credencial por subcadena y valores con forma de clave (`sk-`,
  `otk_v1_`, `AIza`, `AQ.`, `Bearer`) en `what`, `permission`, `why` y en el hash
  `dataRef`.
- No se dice «inmutable». La alteración se detecta; no se impide.
- `public/_headers` y el servidor de desarrollo envían
  `require-trusted-types-for 'script'; trusted-types agentify-website`. El runtime crea
  esa política. Sin el nombre `agentify-website` el chat se apaga (issue upstream #58).
  Con ambos, el campo de chat sigue presente.

### Pendiente

Reporte EU AI Act / ISO 42001, módulo reutilizable, issue `x-rastro` y landing con scroll.
El repositorio remoto sigue **privado**.

---

## English

### What this milestone includes

- **Conformant site:** `agent-manifest.json`, a resolved 2-agent JSON network,
  `links.json`, CORS, `agent-mcp.json` and `.well-known/` discovery, and the spec runtime
  vendored **unmodified**.
- **Automatic registrar** on `TraceBus`, including the real partner interaction
  (`remote_call`).
- **Signed ledger** per agent: RFC 8785 canonical JSON, SHA-256, Ed25519 and `did:key`.
  The private key is **non-extractable**. An older extractable demo identity is
  regenerated and its previous chain is dropped.
- **`rastro-log-v1` export** with public keys and, additively, `rastro-receipt-v1`
  receipts. It never includes the private key or the BYOK key.
- **Verifier** for one or more files. Green or red, first break, last head seen and
  witness coverage. A re-signed chain can be green on its own: it is **internally
  valid**. With the other origin's receipt it is red and names the witness.
- **Two origins.** The partner (`:5174`) has its own registrar, its own `did:key`
  identities and its own IndexedDB. Its origin only serves files; it does not observe the
  execution, which runs in the caller's browser.
- **Peer receipts** through the bridge action `rastro_witness` (`effect: "write"`). Each
  side stores the other's receipt and anchors it in its chain. If the partner does not
  offer the action, the interaction stays unilateral (`witness: none`).
- **Permission guard** on two layers (site module and `engine.actions.execute`), with a
  public deny-by-default policy. `deny-partner-writes` and `deny-purge` block and leave a
  signed entry.
- **ES/EN** in Rastro's shell. The vendored runtime UI is English only and is not
  translated, because that would mean patching `runtime/`.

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
The partner is at <http://localhost:5174/>.

Default inference is `browser://mock`: no key needed. The runtime's **⚙ AI model
settings** panel (English only) supports BYOK. Rastro never records, traces, stores or
exports that key.

### Demo walkthrough

1. Chat with the agent. Ask about the simulated archive so the mock calls the partner.
   After a successful `remote_call`, **Exchange receipts with localhost:5174** appears.
2. That click goes through the guard. The runtime opens the partner window and its
   confirmation. Both origins store the other's receipt.
3. **Export ledger** downloads A. On the partner, **Export ledger B** downloads B.
4. **Alter one entry (simulation)** changes an entry without recomputing its signature.
   The verifier flags it. **Restore** returns a valid state.
5. **Rewrite A's ledger (simulation)** replaces one `why`, recomputes hashes, re-signs
   with the real key and relinks every later entry. Backup and restore are included.
   A alone is green (internally valid). A plus B's export is red and names the witness.
6. In **Guard**, the test buttons use `prepare` / `execute`. The simulated partner write
   (`release_record`) and the simulated purge are blocked, with rule and reason, and the
   entry is in the ledger.

The verifier and the ledger share this site's storage. Clearing the site's data clears
both. The receipt stored on the other origin is what still exposes a rewrite.

### What receipts prove, and what they do not

A signed receipt proves that an origin declared a head hash at a given moment. It does
not prove the interaction's content is true. It does not protect entries after the last
receipt. It does not resist both sides colluding or storage being deleted. A partner
without the Rastro module cannot sign.

### How the guard is used

`public/rastro-policy.json` is loaded once (`credentials: "omit"`, `cache: "no-store"`).
Its SHA-256 is written to the ledger at startup. If it fails to load, everything is
denied and the UI says so. The decision is pure: every matching rule counts, a deny
wins, and no match means deny. Before the rules, the origin must be `http(s)` and listed
in the published manifest's `allowed_peers` (or `open` mode and not in `deny_origins`).
Origins the runtime adds after a visitor-chosen link are ignored.

If the `engine.actions.execute` hook is missing or the plan shape changed, the UI shows
**Guard inactive** and disables actions. Nothing runs without the guard.

### Tests and build

```bash
npm test             # Vitest, no browser: core, receipts, guard, canaries
npm run build        # main site in dist/
npm run build:partner
npm run e2e          # headless Chrome over CDP; not part of npm test
npm run preview
npm run preview:partner
```

`npm run e2e` starts both dev servers if they are down, launches headless Chrome and
walks boot, the guard, the receipt exchange, both exports and the rewrite caught by the
witness. It needs Node 22+ and Google Chrome or Chromium.

### Conformance and versions

- Spec: **MVP Profile 0.3** (18 Nov 2026).
- Spec repo at the close of milestone 2: `HEAD` `59efd72` (20 Dec 2026). The prompt
  started from `e648b7e`. The runtime was replaced wholesale from that `HEAD`; it was
  not patched.
- Aggregate runtime hash: `4a96486855b6408e7c2fc7cb7b39f3f4ff065bea5fc33fe9640da8a3dc9a6a8f`.
- Upstream issue [#63](https://github.com/cognizant-ai-labs/agentic-web/issues/63) (peer
  policy) is still open. [#32](https://github.com/cognizant-ai-labs/agentic-web/issues/32)
  (official hooks) is still open. The definitive validator is not published; the
  provisional scripts are `build_network.mjs --check` and `check_partner.mjs`.
- Apache-2.0. The runtime keeps its `LICENSE.txt`.

### Security

- The private key is non-extractable and never leaves IndexedDB.
- The BYOK key lives only in the runtime's settings panel.
- Credential names are redacted by substring, and credential-shaped values (`sk-`,
  `otk_v1_`, `AIza`, `AQ.`, `Bearer`) are redacted in `what`, `permission`, `why` and in
  the `dataRef` hash.
- Never "immutable". Alteration is detected, not prevented.
- `public/_headers` and the dev server send
  `require-trusted-types-for 'script'; trusted-types agentify-website`. The runtime
  creates that policy. Without the name `agentify-website` the chat disappears
  (upstream issue #58). With both, the chat field stays usable.

### Still open

EU AI Act / ISO 42001 report, a reusable module, the `x-rastro` issue and a scroll
landing. The remote repository stays **private**.

---

## Licencia y atribución / License and attribution

Apache License 2.0. Ver `LICENSE`.

El runtime en `public/runtime/` y `partner/public/runtime/` es una copia de
[nsDeploy](https://github.com/cognizant-ai-lab/nsdeploy) con las ediciones oficiales de
[agentic-web](https://github.com/cognizant-ai-labs/agentic-web) en `59efd72`. Conserva su
`LICENSE.txt`. / The runtime is a copy of nsDeploy with the official agentic-web edits at
`59efd72`; its `LICENSE.txt` is preserved.
