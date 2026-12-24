# Reporte integrador — cierre hito 3b

Fecha: 23 dic 2026. Trabajo local sobre `main`. No hubo push, publicación, despliegue, issue/PR upstream ni aseo pre-publicación. Los cuatro archivos de entrada sin seguimiento se conservaron.

## Arreglo 1 — MIME y sustitución de orígenes

- El middleware de `scripts/origins.mjs` ahora solo lee los cuatro archivos de texto conocidos que pueden contener marcadores (`agent-manifest.json`, `rastro-policy.json`, `rastro.network.json` y `bridge/bridge-actions.js`). Comprueba la extensión y la ruta antes de leer como UTF-8; un archivo binario, sin extensión o fuera de esa lista pasa a `next()` y Vite lo sirve.
- Los archivos JSON llevan `application/json; charset=utf-8`; JS/MJS llevan `text/javascript; charset=utf-8`. `action-bridge.html`, `site-actions.js`, README y LICENSE quedan a cargo de Vite.
- Test HTTP con `createServer`: en los dos orígenes, el puente responde HTML, el manifiesto JSON y los dos módulos de acciones JavaScript; el marcador del manifiesto se sustituye. `vite preview` también respondió `200 text/html;charset=utf-8` para `/bridge/action-bridge.html`. Preview sirve el build, donde los marcadores ya se sustituyeron.

## Arreglo 2 — nivel del verificador y el reporte

- `src/ui/verification-level.js` es la única regla usada por el verificador y el reporte. Un recibo cruzado debe estar verificado, coincidir con la cabeza observada y demostrar un origen emisor distinto; el DID observado debe estar cargado. Para recibos emitidos por un DID cargado, el head del emisor también debe coincidir. Un recibo presentado por separado o un ancla independiente ya guardada puede cubrir el head observado aunque no esté cargada la bitácora emisora.
- Los recibos que vienen dentro de la exportación de A no se tratan como anclas independientes. El verificador solo persiste como anclas los recibos cargados por separado; el almacén de anclas filtra registros antiguos que carecen de procedencia independiente.
- Cobertura y nivel se calculan por DID. La UI distingue testigo cruzado, recibos locales y ausencia de cobertura; el nivel fuerte dice hasta qué `seq` llega la cobertura cruzada.
- Tests con el handshake A/B real: A sola acotada aunque traiga recibos; A+B fuerte con `rastro_clerk` primero en cobertura; A reescrita sola acotada; A reescrita+B inválida. Se verifica también el caso de un recibo B cargado como ancla independiente. El reporte usa los mismos resultados y da acotado/strong según esos casos.
- `docs/FORMAT.md` documenta la regla ES/EN y los cuatro escenarios requeridos.

## Arreglo 3 — coherencia I2

- `witnessButtonDisabled()` centraliza el estado final del botón. `inactive` siempre lo deja deshabilitado, también durante un intercambio pendiente; `deny-all` conserva los controles habilitados salvo mientras la operación está ocupada.
- Los motivos conocidos de la guardia se traducen a ES/EN; los motivos nuevos se muestran tal cual. El render de idioma vuelve a calcular el panel y conserva estado de botón y texto coherentes.
- Hay pruebas unitarias para estados y traducciones, y el E2E conserva su aserción de botón deshabilitado en `inactive`.

## Arreglo 4 — reporte, duplicado y commits

- El Markdown ES traduce fecha, estado, primera rotura, inventario, periodo, conteos, política, identificador, default, permitidas/bloqueadas y cobertura. Traduce también las notas EU AI Act / ISO 42001 y explica en ES/EN que los recibos del par entran solo por la cobertura calculada por el verificador. No hay un renderizador HTML imprimible separado.
- Se conservó `partner/public/partner.network.json`: referencias históricas en los prompts/documentos aconsejan no retirarlo. `tests/networks.test.js` ahora falla si diverge byte a byte de `partner_archive.network.json`, destino vigente del manifiesto.
- Desviación menor declarada: el hito 3 agrupó cambios en commits por código/documentación/estilo, no uno por cada parte. Este cierre se entrega en un commit local agrupado.

## Verificación

- Antes de editar, `npm test`: 99/99; `npm run build`, `npm run build:partner` y `npm run build:prod-example`: OK. El E2E inicial reprodujo el timeout de 60 s en `engine.run()`.
- Final: `npm test` **105/105**, 15 archivos. `npm run build`, `npm run build:partner` y `npm run build:prod-example`: OK. Build de ejemplo: `PASS: parameterized HTTPS builds contain configured origins and no local origins or markers`.
- E2E final completo: `PASS: boot, guard, receipts, exports, verifier and witness rewrite`; datos finales: `{"entriesA":48,"entriesB":3,"receiptsA":2,"receiptsB":2}`. La config Vite conservó `require-trusted-types-for 'script'; trusted-types agentify-website`.
- Validador upstream `check_partner.mjs` desde `/tmp/agentic-web-rastro` (clon externo fijado en 287d599): Rastro → par, exit 0; par → Rastro, exit 0.
- Runtime: `public/runtime/` y `partner/public/runtime/` son idénticos; cada blob local coincide con upstream `59efd72` (`skills/agentify-website/runtime/`). Hash agregado de referencia: `4a96486855b6408e7c2fc7cb7b39f3f4ff065bea5fc33fe9640da8a3dc9a6a8f`.
- Build de ejemplo sin `localhost:5173`, `localhost:5174` ni marcadores. Búsqueda en código/docs nuevos: sin términos vetados en afirmaciones ni tokens con forma de secreto; la única mención en código es el comentario que prohíbe «inmutable».
- La inspección funcional corrió en Chrome headless. No se hizo una revisión visual con capturas a 1280/390 px; el host de CUA no estuvo disponible en la sesión anterior.

## Pendiente sujeto a OK de Francisco

- Actualizar el runtime de `59efd72` a `287d599`, en un cambio separado con su revisión de consentimiento.
- Ejecutar el aseo pre-publicación.
- Desplegar en Netlify.

Cada uno requiere OK explícito de Francisco. Ninguno se hizo en este cierre.

## Resumen para revisión (10 líneas)

1. Reproduje primero el fallo E2E de 60 s y corregí el middleware de MIME en ambos orígenes.
2. La prueba HTTP cubre HTML, JSON, JS y sustitución de marcadores en dev.
3. Preview devuelve `text/html` para el puente; sus marcadores vienen del build ya resuelto.
4. Verificador y reporte comparten una sola regla de nivel basada en recibo cruzado independiente.
5. Los cuatro casos A, A+B, A2 y A2+B pasan en pruebas; A+B muestra fuerte pese al orden de `rastro_clerk`.
6. I2 conserva botón y texto coherentes en `inactive` y traduce motivos ES/EN.
7. El Markdown ES queda localizado; los recibos del par se explican mediante la cobertura del verificador.
8. El duplicado de red se conserva con prueba byte a byte; el runtime sigue en `59efd72`.
9. Verificación final: 105/105, tres builds, E2E y validadores upstream en verde.
10. Sin revisión visual móvil/escritorio; sin push, publicación, aseo ni despliegue.
