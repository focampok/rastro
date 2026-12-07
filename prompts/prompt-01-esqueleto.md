# Prompt 1 — Esqueleto de Rastro (P0 ítems 1–6)

Pega este prompt completo en tu agente de código. Es el primer hito de **Rastro**, un sitio agéntico conforme a la *Minimum Viable Specification for a Worldwide Agentic Web*, para el Open Agentic Web Challenge. Trabajas en un repo local nuevo llamado `rastro`. El dueño del proyecto es Francisco Ocampo. Tú construyes; no despliegues, no publiques y no crees un remoto (GitHub ni otro) sin su OK explícito.

## Antes de escribir código

1. Relee en `HEAD` de `https://github.com/cognizant-ai-labs/agentic-web` la spec `docs/worldwide_agentic_web_mvp_spec.md` y el runtime en `skills/agentify-website/runtime/`. Última revisión (22 nov 2026, GT): spec **MVP Profile 0.3** (18 November 2026), commit de la spec `a0ceda3`; `HEAD` del repo entonces `e342997`. Si `HEAD` o la cabecera de la spec cambiaron, adapta el sitio a lo vigente y anótalo en el informe. 0.2 y 0.3 son técnicamente iguales (confirmado por el maintainer en discussion #54); un validador no debe rechazar campos desconocidos del manifiesto.
2. Copia el runtime del skill **sin modificar ningún archivo dentro de `runtime/`**. Es una copia de nsDeploy (`53a787c`) con ediciones oficiales ya presentes; no añadas más. Conserva `runtime/LICENSE.txt` (Apache-2.0) y atribuye en el README.
3. No instales dependencias pesadas. Stack: **vanilla JS + Vite**, WebCrypto, IndexedDB. Tests con el runner de Vite (`vitest`). Cero backend, cero servicios de terceros obligatorios, cero librerías de cripto.

## Alcance de este hito (solo P0 1–6)

- Sitio estático conforme: `agent-manifest.json`, red Neuro SAN **resuelta en JSON** (sin includes ni variables de entorno) de **≥2 agentes**, `links.json`, CORS en artefactos públicos, runtime vendorizado sin parchear, inferencia por defecto + BYOK opcional.
- Registrador automático suscrito a `TraceBus` (no depende de que el modelo llame una tool).
- Exportar bitácora JSON autocontenida (entradas + llaves públicas + hash cabeza).
- Página verificador: verde/rojo, indica en qué entrada se rompe; guarda el último hash cabeza visto por cada `did:key`.
- Demo de alteración en vivo + carga de una red desde un **segundo origen**, registrada en la bitácora de Rastro.
- Toggle ES/EN.
- Clave opcional `x-rastro` en el manifiesto: declara que la red publica bitácora verificable y el formato (`rastro-log-v1`). **Prohibido** poner llave pública o hash cabeza en el manifiesto (el sitio es estático y no puede actualizarlos).

**Fuera de este hito (se diseñan interfaces, no se implementan):** ítem 7 (recibos firmados entre pares) e ítem 8 (guardia de permisos que bloquea acciones). También fuera: landing con scroll/GSAP, reportes regulatorios, issue a la spec, backend, blockchain, parchear `runtime/`.

## Stack, cripto y lenguaje

- Ed25519 y SHA-256 **solo** con WebCrypto (`crypto.subtle`, algoritmo `'Ed25519'`). En Chrome 137+, Edge 137+, Firefox 129+ y Safari 17+ (Baseline desde 2025). Al arrancar, detecta soporte (`SubtleCrypto.supports?.('sign', 'Ed25519')` o un `generateKey` de prueba). Si falta, muestra un mensaje claro en ES/EN y deshabilita firma/registro; **no** añadas tweetnacl, libsodium ni similar.
- JSON canónico: **RFC 8785** (JCS), implementado en nuestro código, con tests de vectores conocidos.
- `did:key` por agente (multibase `z` + multicodec `0xed01` + 32 bytes de llave pública Ed25519). Llaves en IndexedDB; la privada **nunca** se exporta ni se escribe en la bitácora, trazas o UI.
- La llave BYOK del visitante **nunca** se registra, traza, persiste ni aparece en la bitácora. El registrador debe filtrar campos de credenciales en los eventos de `TraceBus`.
- Pitch: «trazabilidad verificable» / «a prueba de alteraciones». **Nunca** «inmutable» (el dueño puede borrar su almacenamiento; se garantiza la detección). Sin jerga web3/cripto en UI ni README (se puede nombrar Ed25519/SHA-256 en la sección técnica). Sponsors del reto, si aparecen, solo como «powered by».
- Todo dato de demostración (reservas, permisos, nombres, etc.) se etiqueta **«simulado» / «simulated»** en UI y en las entradas.
- Licencia del repo: **Apache-2.0** (recomendada, igual que el runtime). Incluye `LICENSE` y conserva el aviso del runtime.

## Estructura del repo

```
rastro/
  LICENSE
  README.md                 # bilingüe ES + EN
  package.json
  vite.config.js            # dos orígenes locales (p. ej. 5173 y 5174) + cabeceras CORS
  index.html                # origen Rastro: chat/runtime + bitácora + demo de alteración
  verifier.html             # verificador (puede ser misma SPA, ruta /verifier)
  public/
    agent-manifest.json
    links.json
    rastro.network.json     # red resuelta, ≥2 agentes
    site-actions.js
    bridge/                 # plantilla oficial del skill, sin cambios de runtime
    runtime/                # copia intacta del skill + LICENSE.txt
    _headers                # CORS para hosting estático (Netlify/Cloudflare style)
  partner/                  # segundo origen (§6)
    index.html
    public/agent-manifest.json
    public/links.json
    public/partner.network.json   # ≥2 agentes, datos simulados
    public/runtime/         # misma copia intacta
  src/rastro/
    canonical.js
    id.js                   # did:key + WebCrypto
    chain.js                # hash, firma, verificación
    store.js                # IndexedDB
    logger.js               # suscripción a TraceBus
    export.js
    verify.js
    hooks.js                # stubs para el prompt 2 (ítems 7 y 8)
    i18n.js
  src/ui/
  tests/                    # vectores conocidos: JCS, cadena, firmas, alteración
```

Arranque local: dos procesos Vite (o un `vite.config.js` + un config del par) para origen Rastro en `:5173` y origen par en `:5174`. Scripts en `package.json`: `dev`, `dev:partner`, `test`, `build`. El manifiesto de Rastro lista `http://localhost:5174` en `allowed_peers` y usa `peer_policy.mode` `"closed"`. Configura CORS (`Access-Control-Allow-Origin: *`) al menos en `agent-manifest.json`, `*.network.json`, `links.json` y, si se sirven, `.well-known/*`, tanto en Vite (dev) como en `public/_headers` (referencia: ejemplos de la spec). En producción el par será otro origen HTTPS; deja esa URL fácil de cambiar.

## Sitio conforme y red

Sigue la tabla §3.3 de la spec y el esqueleto observado en el skill (`templates/agent-manifest.json`). Campos mínimos: `networks` (≥1 entrada con `name`, `front_man`, `hocon` apuntando al JSON resuelto), `llm_router` (default + `byok_router`), `allowed_peers`, `peer_policy`, `deployment.mode: "static"`, `actions` (`version: 1`, `module`, `agentTools`). Inferencia por defecto: para desarrollo local usa un default que permita probar **sin** clave del visitante (p. ej. `llm_router.mock: true`, aceptado por el maintainer en #54); BYOK queda en el panel que ya trae el runtime.

Red de Rastro (origen `:5173`), datos de negocio **simulados**: `front_man` `rastro_desk` (explica la bitácora y deriva consultas) y `rastro_clerk` (describe cómo se registra una decisión; no inventa expedientes reales). Red del par (origen `:5174`): otro `front_man` + un especialista, tema simulado distinto (p. ej. una mesa de archivo). En `tools` del front de Rastro incluye el enlace a la red del par (URL `http://localhost:5174` + nombre de red) para la demo §6. En el manifiesto de Rastro:

```json
"x-rastro": { "bitacora": true, "format": "rastro-log-v1" }
```

Nada más: ni `did`, ni llave, ni `head`.

Montaje: llama a `boot()` del runtime **sin editarlo**. En `skills/agentify-website/runtime/index.js`, `boot()` crea un `TraceBus`, monta la UI y devuelve `{ engine, trace, actions }`; también asigna `window.__nsweb = { engine, trace }`.

## Registrador, export y verificador

Ganchos exactos (rutas en el repo de la spec; en nuestro repo viven bajo `public/runtime/`):

- `TraceBus` (`trace.js`): `class TraceBus extends EventTarget`; eventos `"event"` (`detail` con `phase`, `kind`, `seq`, `wall`, etc.). Métodos `start` / `update` / `end` / `fail` / `note` / `export`.
- Suscríbete **después** de `boot()`: `trace.addEventListener("event", handler)`. El registrador corre solo en el origen de Rastro. Una carga del par deja huella en esa bitácora (p. ej. spans `remote_fetch` o notas de `consent` que emite `engine.js`).
- No parchees `runtime/`. No dependas de que el modelo llame una tool para registrar.

Cada agente de la red de Rastro tiene su propio `did:key` y su propia cadena (entrada enlazada al hash de la anterior de ese agente; génesis: `prev` = 64 ceros hex). Cada entrada, JSON canónico, incluye al menos: `did`, `seq`, `timestamp`, `what`, `permission`, `dataRef` (hash o referencia, **nunca** el dato privado ni claves), `why` (si el evento de traza lo aporta; si no, indícalo), `prev`, `hash` (SHA-256 del canónico **sin** `hash` ni `signature`), `signature` (Ed25519 sobre esos mismos bytes). Guarda en IndexedDB.

Campo `permission` en este hito: el permiso o alcance que el evento de traza permita inferir (p. ej. origen, kind del span, acción si viene en el evento). Si no hay dato, usa un valor explícito como `"unspecified"`; no lo inventes. El ítem 8 (prompt 2) lo enriquecerá.

Export descargable, autocontenido, sin llaves privadas ni secretos BYOK. Forma canónica:

```json
{
  "format": "rastro-log-v1",
  "exportedAt": "<ISO-8601>",
  "agents": [
    {
      "did": "did:key:z...",
      "publicKey": "<multibase o hex de la llave pública Ed25519>",
      "head": "<sha-256 hex>",
      "entries": []
    }
  ]
}
```

Verificador (`verifier.html`): pegar o subir el JSON → valida canónico, cadena, firmas y, si ya vio ese `did:key`, compara el `head` con el último guardado (detecta una reescritura completa que aún sea una cadena internamente válida). Resultado verde o rojo, y el índice/id de la **primera entrada que rompe**. Persistencia propia (localStorage o IndexedDB del verificador).

Demo de alteración en vivo (origen Rastro): control explícito, etiquetado como simulación, que altera una entrada ya guardada (o reescribe la cadena) y permite reexportar. El verificador debe ponerse rojo y señalar la rotura. No uses la palabra «inmutable».

## Interfaces para el prompt 2 (obligatorio dejarlas, no implementarlas)

En `src/rastro/hooks.js`:

- `wrapExecute(execute, context)` — debe devolver `execute` sin cambiar el comportamiento. En el prompt 2 (ítem 8) consultará peer-policy + política local, bloqueará si no está permitida y registrará el intento negado.
- `onPeerInteraction(event)` — no-op. En el prompt 2 (ítem 7) intercambiará recibos firmados entre orígenes.

Úsalos ya: en `site-actions.js`, envuelve cada `execute` con `wrapExecute` **antes** de `actions.register(...)`. Motivo (revisión 22 nov): `ActionRegistry.register` guarda esa función (`actions.js` ~70–86); `serveActionBridge` llama `entry.execute` directo (`action-transport.js` ~225) y **no** pasa por `ActionRegistry.execute`. El logger, al ver contacto con un par, llama `onPeerInteraction`. Documenta ambos stubs en un comentario corto.

## Tests, README y lo que no debes hacer

Tests unitarios con vectores conocidos (fijos en el repo): canónico RFC 8785; hash de cadena (génesis y eslabón); firma/verificación Ed25519; detección de alteración de un campo, de `prev` y de una reescritura completa (head distinto al último visto). Si un test de firma no puede correr en Node sin WebCrypto Ed25519, usa el WebCrypto de Node 20+ o un entorno de test con `crypto.subtle`; no añadas una librería de cripto «solo para tests».

README bilingüe: qué es Rastro (trazabilidad verificable, a prueba de alteraciones), cómo arrancar los dos orígenes, cómo correr tests, cómo usar bitácora / export / verificador / demo, conformidad con la spec, atribución Apache-2.0 del runtime, aviso de no desplegar aún. Marca simulados.

**No** despliegues a un host público, **no** crees el repo remoto, **no** abras PRs ni issues, **no** inscribas el reto, **no** gastes ni contactes a nadie.

## Criterios de aceptación

- [ ] `HEAD` de la spec y del runtime se releyeron; desviaciones anotadas.
- [ ] `public/runtime/` es copia intacta, con `LICENSE.txt`.
- [ ] Manifiesto + red JSON ≥2 agentes + `links.json` + CORS; `x-rastro` sin llave ni head.
- [ ] `boot()` funciona; BYOK del runtime intacto; ninguna clave en bitácora/trazas/export.
- [ ] El registrador se suscribe a `TraceBus` y escribe cadenas firmadas por agente en IndexedDB.
- [ ] Export JSON autocontenido; verificador verde en un export íntegro y rojo (con la entrada) si se altera; detecta reescritura completa vía último head visto.
- [ ] Demo de alteración en vivo, etiquetada como simulada.
- [ ] Un segundo origen carga su red desde Rastro y eso queda en la bitácora de Rastro.
- [ ] Toggle ES/EN; copy sin «inmutable» ni jerga web3; sponsors solo «powered by».
- [ ] `wrapExecute` y `onPeerInteraction` existen y están conectados, sin implementar 7 ni 8.
- [ ] Tests de los vectores de arriba en verde; README bilingüe; licencia Apache-2.0.
- [ ] Nada publicado ni remoto creado.

Al terminar, entrega un resumen para revisión: estructura creada, cómo arrancar, resultados de tests, decisiones o desviaciones respecto a este prompt (incl. cualquier cambio de la spec/runtime respecto a `e342997` / 0.3), y lo que queda pendiente para el prompt 2.
