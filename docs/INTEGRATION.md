# Integrar `rastro-core` / Integrating `rastro-core`

## Español

1. Sirve `public/rastro-core/` desde el mismo origen HTTPS que el sitio; es ESM plano y no requiere bundler ni dependencias externas.
2. Después de iniciar el runtime conforme a Worldwide Agentic Web MVP, crea `createIndexedDbStore()` y `createGuardFromUrls({ manifestUrl, policyUrl, siteOrigin, store, network, frontMan })` con valores propios del sitio.
3. Inicializa `initLedger({ trace, engine, store })` para observar `TraceBus`. Envuelve las acciones del sitio con `guard.wrapExecute(execute, definition)` antes de registrarlas y llama `guard.installEngine(engine)` tras `boot()`.
4. Exporta con `exportLedger(store)` y verifica con `verifyDocuments([documento])`. Para testigos, registra una acción puente `rastro_witness` y pásala a `receiveWitness` en el otro origen.
5. Configura `RASTRO_ORIGIN` y `PARTNER_ORIGIN` en build. No edites el runtime; instala las envolturas fuera de él.

El protocolo necesita que ambos orígenes integren el módulo para firmar recibos. Un recibo prueba un head declarado, no que el contenido sea verdadero. Los datos deben redactarse antes de registrarlos.

Ejemplo mínimo:

```js
import { createIndexedDbStore, initLedger, createGuardFromUrls, exportLedger, verifyDocuments } from "/rastro-core/index.js";
const store = createIndexedDbStore();
const guard = await createGuardFromUrls({ manifestUrl: "/agent-manifest.json", policyUrl: "/rastro-policy.json", siteOrigin: location.origin, store, network: "my-network", frontMan: "my-agent" });
guard.installEngine(engine);
const logger = await initLedger({ trace, engine, store });
const document = await exportLedger(store);
const result = await verifyDocuments([document]);
```

## English

1. Serve `public/rastro-core/` from the same HTTPS origin as the site. It is plain ESM and needs no bundler or external dependency.
2. After starting a Worldwide Agentic Web MVP conforming runtime, create `createIndexedDbStore()` and `createGuardFromUrls({ manifestUrl, policyUrl, siteOrigin, store, network, frontMan })` with site-specific values.
3. Start `initLedger({ trace, engine, store })` to observe `TraceBus`. Wrap site actions with `guard.wrapExecute(execute, definition)` before registration and call `guard.installEngine(engine)` after `boot()`.
4. Export with `exportLedger(store)` and verify with `verifyDocuments([document])`. For witnesses, register a `rastro_witness` bridge action and call `receiveWitness` on the other origin.
5. Set `RASTRO_ORIGIN` and `PARTNER_ORIGIN` at build time. Do not edit the runtime; install wrappers outside it.

Both origins must integrate the module to sign receipts. A receipt proves a declared head, not that content is true. Redact data before recording it.

```js
import { createIndexedDbStore, initLedger, createGuardFromUrls, exportLedger, verifyDocuments } from "/rastro-core/index.js";
const store = createIndexedDbStore();
const guard = await createGuardFromUrls({ manifestUrl: "/agent-manifest.json", policyUrl: "/rastro-policy.json", siteOrigin: location.origin, store, network: "my-network", frontMan: "my-agent" });
guard.installEngine(engine);
const logger = await initLedger({ trace, engine, store });
const document = await exportLedger(store);
const result = await verifyDocuments([document]);
```
