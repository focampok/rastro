# CONTRACT — Contrato interno de Rastro

> Dueño: **integrador**. Este contrato describe las interfaces que ya existen en el
> repositorio y las que el prompt 2 debe respetar. No sustituye la
> [spec oficial](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md):
> si hay conflicto, manda la spec.
>
> Se decidió trabajar con **un solo agente** (ver `docs/ANALISIS_SEGREGACION.md`), así que
> este contrato es documentación interna y guía para el siguiente hito, no una frontera
> entre worktrees.

## 1. Interfaces entre capas

| Operación | Entrada | Salida | Errores posibles |
|---|---|---|---|
| Runtime → registrador | Eventos `CustomEvent("event")` del `TraceBus` (`detail` con `phase`, `kind`, `seq`, `wall`, `origin`, `peerOrigin`, `agent`, `tool`, `parent`, `id`, …) | Entrada firmada en IndexedDB | `no-ed25519`, `no-network`, `no-agents`, `append-failed` |
| Sitio → acción | `registerActions(actions)`; `actions.register(definición)` | Acción `get_ledger_state` | El runtime rechaza definiciones inválidas; la acción devuelve `{ok:false, reason}` si el ledger no está listo |
| Núcleo → export | `exportLedger()` | Documento `rastro-log-v1` | Error de IndexedDB |
| Verificador | `verifyLog(log, lastSeen)` | `{ok, agents, firstBreak, headUpdates}` | `format`, `agent`, `entry`, `head`, `rewrite` |
| Hooks (prompt 2) | `wrapExecute(execute, context)`, `onPeerInteraction(event)` | Hoy: no-op | — |

### Hooks del prompt 2

- `wrapExecute` se aplica a cada `execute` antes de `actions.register(...)` en
  `public/site-actions.js`. En el prompt 2 consultará peer-policy + política local,
  bloqueará acciones no permitidas y registrará el intento denegado.
- `onPeerInteraction` se invoca desde el registrador al observar `remote_fetch` y
  `consent`. En el prompt 2 intercambiará recibos firmados entre orígenes.
- Hay dos copias de los hooks: `src/rastro/hooks.js` (código empaquetado) y
  `public/rastro-hooks.js` (la que carga `site-actions.js` por URL). Deben mantenerse
  sincronizadas.

## 2. Modelo de datos

### Entrada de bitácora

| Campo | Tipo | Regla |
|---|---|---|
| `did` | string | `did:key:z...` del agente dueño de la cadena |
| `seq` | integer | Empieza en 0 y incrementa de uno en uno por agente |
| `timestamp` | string | ISO-8601 UTC |
| `what` | string | Resumen seguro del evento de traza; nunca datos crudos |
| `permission` | string | Permiso/alcance inferido (origen, peer, kind, effect, toolKind, decision) |
| `dataRef` | string | `sha256:<hex>` del evento redactado; nunca el dato privado |
| `why` | string | Motivo de la traza o `not provided by trace` |
| `prev` | string | Hash de la entrada anterior; 64 ceros en el génesis |
| `hash` | string | SHA-256 de `canonicalize(entrada sin hash ni signature)` |
| `signature` | string | Ed25519 hex sobre los mismos bytes canónicos |

### Export

```json
{
  "format": "rastro-log-v1",
  "exportedAt": "<ISO-8601>",
  "agents": [
    { "did": "did:key:z...", "publicKey": "<hex 32 bytes>", "head": "<sha-256>", "entries": [] }
  ]
}
```

### IndexedDB

- `rastro-ledger` → `agents` (`id`, `did`, `publicKeyHex`, `publicKeyRaw`, `privateKey`,
  `seq`, `head`), `entries` (clave `did|seq`), `meta` (respaldo de la demo de alteración).
- `rastro-verifier` → `heads` (`did`, `head`, `seq`, `seenAt`).
- La llave privada (`CryptoKey`) vive solo en `agents` y nunca se exporta.

## 3. Identidad y autorización

- Identidad: Ed25519 generado con WebCrypto, codificado como `did:key` (multibase `z` +
  multicodec `0xed01` + 32 bytes).
- La llave privada no sale de IndexedDB.
- Las acciones del sitio son `availability: "local-only"`; el bridge no comparte acciones.
- `peer_policy.mode: "closed"` y `allowed_peers` limita la red par a
  `http://localhost:5174`.
- El prompt 2 añadirá el guardia de permisos; hoy `wrapExecute` devuelve la función intacta.

## 4. Formato de errores y convenciones

- JSON canónico: RFC 8785. Sin espacios; claves ordenadas por unidades UTF-16; números
  finitos; sin surrogates sueltos.
- Fechas: ISO-8601 UTC. Idioma de la UI: ES/EN. Entradas: inglés técnico.
- Errores de acciones: `{ok: false, reason}` cuando el sitio rechaza; excepción solo para
  fallos inesperados.
- Nunca se registran: llaves privadas, claves BYOK, tokens, contraseñas, prompts crudos ni
  resultados crudos.
- No se usa «inmutable»; se usa «trazabilidad verificable» / «a prueba de alteraciones» /
  «tamper-evident».

## 5. Variables de entorno y configuración

| Nombre | Propósito | Quién la define |
|---|---|---|
| `PORT` de Vite | `5173` (Rastro) y `5174` (par) | `vite.config.js` / `partner/vite.config.js` |
| `PARTNER_URL` | `http://localhost:5174/partner_archive` | `src/ui/main.js` y `public/rastro.network.json` |
| `llm_router.base_url` | `browser://mock` por defecto | `public/agent-manifest.json` |
| `llm_router.byok_router` | Router real para BYOK | `public/agent-manifest.json` |

No hay secretos versionados. No hay `.env` obligatorio.

## 6. Mocks y fixtures para trabajo en paralelo

- `browser://mock`: inferencia determinista sin clave; sirve para toda la demo.
- Datos del archivo y de la bitácora: **simulados**, etiquetados en UI y en las entradas.
- Fixtures de test: entradas firmadas construidas en `tests/verify.test.js`.
- El segundo origen (`partner/`) es un mock de integración realista de la spec §6.

## 7. Historial de cambios

| Fecha | Cambio | Solicitado por |
|---|---|---|
| 2026-12-07 | Contrato inicial del hito 1: `rastro-log-v1`, hooks, IndexedDB, export y verificación | Integrador |
