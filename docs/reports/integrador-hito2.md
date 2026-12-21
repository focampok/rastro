# Reporte integrador — hito 2

Fecha: 21 dic 2026. Rama `main`, sin push y sin cambio de visibilidad. El remoto sigue privado.

`.agent.env` no está en el worktree (`.gitignore` ignora `.env.*`). `docs/ANALISIS_SEGREGACION.md` asigna esta fase a un solo agente, con los puertos 5173 y 5174 en Vite. No hay worktrees de rol.

## Hecho

### Parte 0

- **F0.1** Llave Ed25519 no extraíble (`generateKey` con `extractable: false`). IndexedDB sube a la versión 3 y rota identidades de demo extraíbles. `exportKey("pkcs8")` queda rechazado.
- **F0.2** `remote_call` entra en el registrador, con `peerOrigin`, hash de la petición y hash de la vista previa. El texto no se guarda.
- **F0.3** Redacción por subcadena (`key`, `token`, `secret`, `authorization`, `bearer`, `credential`, `password`) y por valor (`sk-`, `otk_v1_`, `AIza`, `AQ.`, `Bearer`). Cubre `what`, `permission`, `why` y `dataRef`. El canario `sk-RASTRO-CANARY-…` no aparece en el almacén ni en el export.
- **F0.4** Spans del par observados en el navegador de quien llama: prefijo `peer:<host>` y permiso `executed-in-caller-browser; not-signed-by-peer`.
- **F0.5** Append serializado con Web Locks (`rastro-<did>`), relectura del head dentro del lock y `add` en lugar de `put`, salvo la demo de alteración.
- **F0.6** Vectores RFC 8785 §3.2.3 y Apéndice B, vector 1 de RFC 8032, known-answer de una entrada, `did:key` fijado y marcado como no verificado externamente (`did:key:z6MktwupdmLXVVqTzCw4i46r4uGyosGXRnR3XjN4Zq7oMMsw`). Integración TraceBus → bitácora → export → verificador. `npm run e2e` versionado en `scripts/e2e/run.mjs`.
- **F0.7** Una reescritura que ya no contiene el head visto reporta `seen.seq` y «la cadena actual no contiene el head visto».
- **F0.8** Un solo núcleo rastreado en `public/rastro-core/`. `scripts/sync-core.mjs` copia esa carpeta a `partner/public/rastro-core/` y esa copia no se versiona. Se eliminaron `src/rastro/` y `public/rastro-hooks.js`.
- **F0.9** Validadores provisionales de upstream, clonado en `/tmp/agentic-web-rastro`. Salida abajo.
- **F0.10** README bilingüe: sin «sin blockchain»; verificador y bitácora comparten el almacenamiento del sitio; la UI del runtime queda solo en inglés y solo se documenta.

### Parte A — testigos

Recibo `rastro-receipt-v1`. Acción de puente `rastro_witness` en los dos orígenes. A→B y B→A guardan el recibo del otro. Nonce y hash evitan duplicar un reintento. El botón aparece después de un `remote_call` exitoso y pasa por `prepare` + `execute`. Un par sin la acción deja `witness.none`. El verificador acepta varios documentos: con el recibo del otro origen, una reescritura re-firmada sale en rojo y nombra al testigo; A sola sale en verde con la frase «Internamente válida» / «Internally valid».

### Parte B — guardia

`public/rastro-policy.json` y la copia del par. `decide()` es pura. Sin coincidencia, deniega. Una denegación gana. Capa 1: `wrapExecute` antes de registrar acciones, también en la entrada del puente. Capa 2: envuelve `engine.actions.execute` y evalúa el plan antes de confirmar. `runtimeAllowedPeers` se ignora (issue #63). `simulate_archive_request` se permite; `simulate_purge_ledger` y `release_record` se deniegan, no borran nada y dejan entrada firmada con regla y motivo. Si la política no carga o el gancho no es una función, la guardia falla cerrada y la UI muestra «Guardia inactiva».

### Tablas

Bitácora, verificador y bitácora del par: columnas en porcentaje, texto con salto, hash y `did:key` truncados, botón Copiar con el valor completo y `title` con el mismo valor. Medido en el navegador:

| Superficie | 1280 px | 390 px |
|---|---|---|
| Bitácora de Rastro | desborde de página 0, desborde de tabla 0, celdas cortadas 0 | igual |
| Verificador, con una bitácora firmada | igual; «Internally valid…»; hash `954047b0e04089…cd7bb347` | igual; `did:key` truncado |
| Bitácora del par | igual, 3 filas | igual |

El clic en Copiar entregó el hash completo de 64 caracteres a `clipboard.writeText`. La ventana de la herramienta no tenía foco, así que la API rechazó la escritura y el botón mostró «—». En una ventana enfocada el mismo camino usa el portapapeles y, si falla, `document.execCommand("copy")`.

### CSP

`public/_headers`, `partner/public/_headers` y los dos servidores de Vite envían `require-trusted-types-for 'script'; trusted-types agentify-website`. Con esa cabecera el chat monta `#ns-input` y acepta texto. `npm run e2e` se volvió a correr después y pasó.

## Resultados

- `npm test`: 11 archivos, 86 pruebas, en verde.
- `npm run build` y `npm run build:partner`: en verde (Vite 8.4.1). `dist/` y `dist-partner/` no se versionan.
- `npm run e2e`: `PASS: boot, guard, receipts, exports, verifier and witness rewrite`. Conteo impreso: `{"entriesA":46,"entriesB":3,"receiptsA":2,"receiptsB":2}`. Se repitió después de activar la CSP, con el mismo pase.
- `public/runtime` y `partner/public/runtime` son idénticos (`diff -rq` sin diferencias).

### Validadores (upstream `59efd72`)

`build_network.mjs --check` contra una copia de los artefactos actuales:

- Rastro: exit 0. Front `rastro_desk`, 2 agentes, 1 toolbox (`website_get_ledger_state`, añadido por el build). WARNING: no hay bloque `cruse`. Aviso de que `http://localhost:5174/partner_archive` solo funciona en esta máquina. Archivos al día: `rastro.network.json`, `agent-mcp.json`, `.well-known/nsdeploy.json`, `.well-known/nsdeploy-agent.json`, puente HTML y manifiesto del puente.
- Par: exit 0. Front `partner_desk`. WARNING: no hay `cruse`. WARNING: `allowed_peers` lista `http://localhost:5173` y ningún agente llama una red ahí. Es esperado: ese origen es política de entrada, no una herramienta de salida.

`check_partner.mjs` en vivo:

- `http://localhost:5174/partner_archive --origin http://localhost:5173`: OK, exit 0.
- `http://localhost:5173/rastro --origin http://localhost:5174`: OK, exit 0.

`rastro_witness` es una escritura del puente. No está en `agentTools`. El checker solo exige ahí las lecturas que el modelo puede llamar.

El repo no versiona HOCON. El `--check` usó como entrada un JSON con la misma forma que la red publicada; el builder confirmó que la red, el descubrimiento y el puente están al día con esa entrada.

## Desviaciones

- El prompt fijaba el runtime de `e648b7e` (hash `d16383d9…`). El `HEAD` de upstream al ejecutar es `59efd72` (20 dic 2026, «Merge pull request #306»). Las dos copias se reemplazaron enteras. Hash agregado nuevo: `4a96486855b6408e7c2fc7cb7b39f3f4ff065bea5fc33fe9640da8a3dc9a6a8f`. No hay parches locales en `public/runtime`.
- El runtime nuevo emite un agente toolbox `website_get_ledger_state`. Sin él, `--check` falla. La bitácora, la UI y el export lo omiten cuando no tiene entradas. El grafo del runtime, que está en inglés y no se parchea, sí lo muestra.
- `.well-known/nsdeploy.json`, `nsdeploy-agent.json` y `agent-mcp.json` se añadieron porque el checker provisional los exige. No existían en el hito 1.
- Issues [#63](https://github.com/cognizant-ai-labs/agentic-web/issues/63) y [#32](https://github.com/cognizant-ai-labs/agentic-web/issues/32) siguen abiertos. No hay validador definitivo.
- La pista de scroll del par se inserta desde `partner/main.js`. Un control de diseño rechazó editar `partner/index.html` por la escala tipográfica; esa página no se forzó.
- Inferencia por defecto: mock. BYOK queda en el panel del runtime. Licencia Apache-2.0. Nada de esto se reabrió.
- F0, A, B y el arreglo de tablas comparten los mismos archivos. Quedan en un commit de producto y otro de documentación, no en un commit por cada letra.

## Límites conocidos

- Un verde de A sola no detecta una reescritura re-firmada. La UI lo dice.
- Los recibos no prueban que el contenido sea cierto, no cubren lo posterior al último recibo, no resisten que los dos lados se pongan de acuerdo y no sobreviven al borrado del almacenamiento.
- Borrar los datos del sitio borra la bitácora y las cabezas vistas del verificador. Rotar una identidad extraíble de demo tira su cadena anterior.
- La UI del runtime sigue en inglés.
- El `did:key` de prueba no está verificado fuera de este repo.
- Copiar desde la herramienta de navegador de esta sesión falló por falta de foco del documento. El valor completo sí viaja en el clic.

## Pendiente (P1)

Reporte EU AI Act / ISO 42001, módulo reutilizable, issue `x-rastro` y landing con scroll. No se abrió ningún issue ni PR.

## Cómo verificar

```bash
npm test
npm run build && npm run build:partner
npm run dev          # http://localhost:5173
npm run dev:partner  # http://localhost:5174
npm run e2e
```

## Archivos fuera de propiedad

Esta fase es de un solo agente. El integrador tocó código, tests, runtime vendorizado, contrato, README y propiedad. No hay worktree ajeno.

## Resumen para revisión

1. Hito 2 cerrado en local: Parte 0 (F0.1–F0.10), testigos A↔B y guardia de dos capas.
2. Las tablas de bitácora, verificador y par ya no se cortan a 1280 px ni a 390 px; hash y `did:key` van truncados, con Copiar.
3. `npm test` 86/86, los dos builds y `npm run e2e` en verde, también con la CSP de Trusted Types.
4. Runtime reemplazado desde upstream `59efd72`, hash `4a964868…`; el pin `e648b7e` del prompt ya no existe en ese `HEAD`.
5. `build_network --check` y `check_partner` en las dos direcciones salen 0. Quedan avisos de `cruse` y de `allowed_peers` del par.
6. Inferencia por defecto en mock, BYOK opcional, runtime en inglés solo documentado, licencia Apache-2.0.
7. Un verde sin el recibo del otro origen se declara límite: «Internamente válida».
8. P1 sigue pendiente: EU AI Act / ISO 42001, módulo reutilizable, issue `x-rastro`, landing.
9. `.agent.env` no estaba; se siguió como agente único, según el análisis de segregación.
10. Nada desplegado, nada público, nada empujado. El remoto sigue privado.
