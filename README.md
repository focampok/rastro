# Rastro

**Trazabilidad verificable para decisiones de agentes.** Sitio agéntico para el
[Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/), conforme a la
[*Minimum Viable Specification for a Worldwide Agentic Web*](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md),
MVP Profile **0.3** (18 nov 2026).

Rastro registra qué decidió un agente, con qué permiso, qué referencia de dato usó y por
qué. Cada entrada se firma (Ed25519) y se enlaza al hash de la anterior. Un verificador
recalcula la cadena y detecta alteraciones, incluidas reescrituras completas. Todo corre
en el navegador: sin backend propio y sin servicios de terceros obligatorios.

**Demo en vivo:** [Rastro](https://rastro.focampo.com) · [Archivo Par](https://rastro-witness.focampo.com)

> **Datos simulados.** La bitácora, el archivo del segundo origen y las acciones de la
> guardia son datos de demostración etiquetados como simulados.

---

## Español

### Qué incluye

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

Los builds de desarrollo usan `RASTRO_ORIGIN=http://localhost:5173` y
`PARTNER_ORIGIN=http://localhost:5174` por defecto. Para producción define ambas variables
sin barra final, ruta ni query; los dos valores deben ser orígenes HTTPS distintos.
`npm run build:prod-example` construye y comprueba ambos sitios con orígenes HTTPS de ejemplo.
Los archivos `deploy/netlify-*.toml` preparan dos builds independientes con los orígenes
definitivos: `https://rastro.focampo.com` (principal) y
`https://rastro-witness.focampo.com` (par).

La inferencia por defecto es `browser://mock`: no necesitas clave. El panel **⚙ AI model
settings** del runtime (en inglés) permite configurar tu propia clave (BYOK). Rastro no
la registra, no la traza, no la persiste y no la exporta.

### Uso de la demo

1. Escribe en el chat. Pregunta por el archivo simulado para que el mock llame al par.
   Cada turno deja entradas firmadas. Tras un `remote_call` exitoso aparece
   **Intercambiar recibos con <host del par>** (`rastro-witness.focampo.com` en
   producción o `localhost:5174` en local).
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

Los estados son `active`, `deny-all` (política/manifiesto o bitácora no disponibles; la
envoltura deniega) e `inactive` (no se instaló el gancho o el plan cambió de forma). En
`inactive` no se ejecutan acciones por el motor y se deshabilitan los controles propios
protegidos por él. Una escritura permitida cuyo registro no se pueda guardar se bloquea
con `log-unavailable`; un bloqueo no persistido se muestra como tal.

### Pruebas y build

```bash
npm test             # Vitest, sin navegador: núcleo, recibos, guardia, canarios
npm run build        # sitio principal en dist/
npm run build:partner
npm run build:prod-example # build parametrizado HTTPS y comprobación de marcadores
npm run e2e          # Chrome headless por CDP; no forma parte de npm test
npm run preview
npm run preview:partner
```

`npm run e2e` arranca los dos servidores de desarrollo si no están arriba, abre Chrome
headless y recorre arranque, guardia, intercambio de recibos, exports y la reescritura
vista por el testigo. Hace falta Node 22+ y Google Chrome o Chromium.

### Reporte de evidencia

El botón **Generar reporte de evidencia** descarga JSON y Markdown desde los datos locales,
los recibos y el resultado del verificador. Las correspondencias con EU AI Act art. 12 e
ISO/IEC 42001 son técnicas y orientativas; no afirman cumplimiento.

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

### Documentación

- [Formato y verificación](docs/FORMAT.md): bitácora `rastro-log-v1`, recibos
  `rastro-receipt-v1`, almacenamiento, guardia y niveles de verificación.
- [Integración](docs/INTEGRATION.md): cómo servir `rastro-core` y conectarlo a un runtime
  conforme.

### Formato

Cada entrada: `did`, `seq`, `timestamp`, `what`, `permission`, `dataRef`, `why`, `prev`,
`hash`, `signature`. El export añade `witness: { format, issued, held }`. El recibo lleva
emisor, contraparte, hash de la interacción (nunca el texto), head, nonce, fecha y firma.

Los spans de un agente del par que corren en el navegador de quien llama se anotan
`peer:<host>` y `peer-interaction; observed-in-caller-browser` solo en spans `agent` y
`tool`. Los eventos de red no se etiquetan como actividad firmada por el par.

### Conformidad y versiones

- Spec: **MVP Profile 0.3** (18 nov 2026).
- HEAD de upstream comprobado el 23 dic 2026: `287d599e180256b79786e30e5a435ef6de88050e`.
  La spec observada sigue en MVP Profile 0.3. El runtime de ese HEAD tiene hash agregado
  `62383a8485fa1e88fb13051ff06bc1b702a38d40f7102297179cbdfcb1919af2`; se conserva sin
  cambios el runtime local fijado en `59efd72` (`4a96486855b6408e7c2fc7cb7b39f3f4ff065bea5fc33fe9640da8a3dc9a6a8f`).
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

El validador definitivo de la spec aún no está publicado; la comprobación usa los
provisionales `build_network.mjs --check` y `check_partner.mjs`. Actualizar el runtime
fijado en `59efd72` al HEAD de upstream requiere una nueva verificación y una nueva copia
en ambos orígenes.

---

## English

### What Rastro includes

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

Development defaults are `RASTRO_ORIGIN=http://localhost:5173` and
`PARTNER_ORIGIN=http://localhost:5174`. For production, set both variables to distinct
HTTPS origins without a trailing slash, path, or query. `npm run build:prod-example`
builds and checks both sites with example HTTPS origins. `deploy/netlify-*.toml` prepares
two independent site builds with the final origins: `https://rastro.focampo.com` (main)
and `https://rastro-witness.focampo.com` (partner).

Default inference is `browser://mock`: no key needed. The runtime's **⚙ AI model
settings** panel (English only) supports BYOK. Rastro never records, traces, stores or
exports that key.

### Demo walkthrough

1. Chat with the agent. Ask about the simulated archive so the mock calls the partner.
   After a successful `remote_call`, **Exchange receipts with <partner host>** appears
   (`rastro-witness.focampo.com` in production or `localhost:5174` locally).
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

The states are `active`, `deny-all` (policy, manifest, or audit storage unavailable; the
wrapper denies), and `inactive` (the hook was not installed or the plan changed shape).
In `inactive`, the engine executes no action and protected page controls are disabled. A
permitted write that cannot be recorded is blocked with `log-unavailable`; an unrecorded
block is shown as unrecorded.

### Tests and build

```bash
npm test             # Vitest, no browser: core, receipts, guard, canaries
npm run build        # main site in dist/
npm run build:partner
npm run build:prod-example # build parametrizado HTTPS y comprobación de marcadores
npm run e2e          # headless Chrome over CDP; not part of npm test
npm run preview
npm run preview:partner
```

`npm run e2e` starts both dev servers if they are down, launches headless Chrome and
walks boot, the guard, the receipt exchange, both exports and the rewrite caught by the
witness. It needs Node 22+ and Google Chrome or Chromium.

### Evidence report

The **Generate evidence report** control downloads JSON and Markdown from local ledger
data, receipts, and verifier results. EU AI Act art. 12 and ISO/IEC 42001 mappings are
technical and indicative; they do not claim compliance.

### Documentation

- [Format and verification](docs/FORMAT.md): `rastro-log-v1` ledger,
  `rastro-receipt-v1` receipts, storage, guard, and verification levels.
- [Integration](docs/INTEGRATION.md): how to serve `rastro-core` and connect it to a
  conformant runtime.

### Conformance and versions

- Spec: **MVP Profile 0.3** (18 Nov 2026).
- Upstream HEAD checked 23 Dec 2026: `287d599e180256b79786e30e5a435ef6de88050e`.
  Its runtime aggregate hash is `62383a8485fa1e88fb13051ff06bc1b702a38d40f7102297179cbdfcb1919af2`.
  The vendored runtime remains at the verified `59efd72` pin
  (`4a96486855b6408e7c2fc7cb7b39f3f4ff065bea5fc33fe9640da8a3dc9a6a8f`).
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

The definitive spec validator is not published yet; checks use the provisional
`build_network.mjs --check` and `check_partner.mjs`. Updating the runtime pinned at
`59efd72` to upstream HEAD requires a new verification and a new copy on both origins.

---

## Licencia y atribución / License and attribution

Apache License 2.0. Ver `LICENSE`.

El runtime en `public/runtime/` y `partner/public/runtime/` es una copia de
[nsDeploy](https://github.com/cognizant-ai-lab/nsdeploy) con las ediciones oficiales de
[agentic-web](https://github.com/cognizant-ai-labs/agentic-web) en `59efd72`. Conserva su
`LICENSE.txt`. / The runtime is a copy of nsDeploy with the official agentic-web edits at
`59efd72`; its `LICENSE.txt` is preserved.
