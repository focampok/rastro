# CONTRACT — Contrato interno de Rastro

> La especificación pública de formato e integración está en [`FORMAT.md`](FORMAT.md) y [`INTEGRATION.md`](INTEGRATION.md). Este documento conserva notas internas del proyecto.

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
| Sitio → acción | `registerActions(actions)`; cada `execute` pasa por `guard.wrapExecute` antes de `actions.register` | Acciones locales y, en el puente, `rastro_witness` | Deniego: `{ok:false, blocked:true, rule, reason}`. El runtime rechaza definiciones inválidas |
| Motor → guardia | `engine.actions.execute(plan, confirm, invocationId)` envuelto tras `boot()` | Recibos de upstream, o `{action, status:"blocked"\|"not_started", rule, reason}` | Si `execute` no es función o el plan no es un arreglo: guardia inactiva, sin ejecutar |
| Núcleo → export | `exportLedger()` | Documento `rastro-log-v1` más `witness` | Error de IndexedDB |
| Verificador | `verifyDocuments(documents, {lastSeen, anchors})` | `{ok, logs, receipts, firstBreak, coverage, anchors}` | `format`, `agent`, `entry`, `head`, `rewrite`, `witness`, `receipt` |
| Testigo | Acción puente `rastro_witness` con `{receipt}` (string, máx. 8192) | `{receipt}` (string de `rastro-receipt-v1`) | `receipt-size`, `receipt-format`, `receipt-invalid`, `caller-mismatch`, `counterparty-mismatch`, `replay` |

### Guardia y testigos

- Una sola copia del núcleo: `public/rastro-core/` (ESM plano). El origen par recibe una
  copia generada y no versionada en `partner/public/rastro-core/` (`npm run sync:core`).
- `decide(request, {manifest, policy})` no hace E/S. `request` lleva `action`, `effect`,
  `availability`, `layer` (`site-module` \| `engine`), `direction` (`local` \| `inbound` \|
  `outbound`), `targetOrigin`, `callerOrigin`, `agent` y `args`.
- La política pública es `public/rastro-policy.json` (y la del par). `default: "deny"`;
  un deny gana; sin política, deny-all. No se consulta `runtimeAllowedPeers`.
- El intercambio de recibos es la acción `rastro_witness` (`effect: "write"`,
  `availability: "bridge"`). Rastro la llama hacia el par y el par puede llamarla hacia
  Rastro. El clic usa `engine.actions.prepare` + `execute`.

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
  ],
  "witness": { "format": "rastro-receipt-v1", "issued": [], "held": [] }
}
```

`witness` es aditivo. Si hubo un `remote_call` y no hay recibos, incluye `none: true`.

### Recibo `rastro-receipt-v1`

JSON canónico RFC 8785. `id` = SHA-256 del payload. `signature` = Ed25519 hex sobre el
payload sin `signature`.

`format`, `issuer` (`did`, `agent`, `origin`), `counterparty` (`origin`, `did?`),
`interaction` (`hash`, `at`, `network`, `direction`), `head` (`seq`, `hash`),
`seenHead?` (`did`, `seq`, `hash`), `nonce`, `issuedAt`, `signature`.

`interaction.hash` es el SHA-256 del canónico de la interacción ya redactada
(`peerOrigin`, `network`, hash de `requestPayload`, hash de `responsePreview`).

### IndexedDB

- `rastro-ledger` versión 3 → `agents` (`id`, `did`, `publicKeyHex`, `publicKeyRaw`,
  `privateKey` no extraíble, `seq`, `head`), `entries` (clave `did|seq`, alta con `add`),
  `witness` (recibos emitidos y guardados), `meta` (respaldos de demo, nonces).
- `rastro-verifier` → `heads` (`did`, `head`, `seq`, `seenAt`) y anclas de recibos.
- Una identidad de demostración cuya llave privada siga siendo extraíble se regenera y
  su cadena anterior se descarta.
- El append se serializa con Web Locks (`rastro-<did>`), relee el head dentro del lock
  y usa `add`.

## 3. Identidad y autorización

- Identidad: Ed25519 generado con WebCrypto `extractable: false`, codificado como
  `did:key` (multibase `z` + multicodec `0xed01` + 32 bytes). La pública se exporta con
  `exportKey("raw")`. La privada no se exporta.
- `peer_policy.mode: "closed"`. Rastro admite `http://localhost:5174`; el par admite
  `http://localhost:5173`.
- La guardia ignora orígenes que el runtime añada después de que el visitante elija un
  enlace. Un origen tiene que estar en `allowed_peers` del manifiesto publicado, o el
  modo `open` tiene que dejarlo fuera de `deny_origins` / `denied_origins`.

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
| 2026-12-21 | Hito 2: núcleo único, llave no extraíble, `rastro-receipt-v1`, guardia en dos capas, `remote_call` | Integrador |
