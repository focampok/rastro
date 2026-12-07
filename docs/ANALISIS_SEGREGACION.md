# Análisis de segregación — Rastro

> Fecha: 7 dic 2026. Integrador. Fuentes: `HANDOFF.md`, `extract.md`, `prompts/prompt-01-esqueleto.md`, `spec-fit.md`, `AGENTS.md` y plantillas del kit.
> Estado del repo al analizar: sin código de producto, sin repositorio git. Solo documentos, kit de agentes y un prompt listo.

## 1. Stack detectado

No hay código que inspeccionar; el stack viene declarado en el handoff y en el prompt 1, no inferido:

| Pieza | Tecnología propuesta |
|---|---|
| Sitio | Estático, HTTPS, sin backend propio |
| Build / dev | Vanilla JS + Vite (dos orígenes locales: Rastro y par) |
| Pruebas | `vitest` |
| Cripto | WebCrypto: Ed25519 + SHA-256 (sin librerías externas) |
| JSON canónico | RFC 8785 (JCS), implementación propia |
| Persistencia | IndexedDB (bitácora y llaves); `localStorage`/IndexedDB en el verificador |
| Red de agentes | Neuro SAN resuelto en JSON (`rastro.network.json`, sin includes) |
| Runtime | Copia intacta del skill `agentify-website`, sin parchear |
| Entrega | Sitio estático conforme a la spec; licencia Apache-2.0 |

El stack está decidido y acotado; no es una incógnita a resolver antes de codificar.

## 2. Áreas de trabajo identificadas

| # | Área | Alcance | Archivos principales (según prompt 1) |
|---|---|---|---|
| A | **Núcleo de trazabilidad** | JCS, `did:key`, cadena de hashes, firmas, IndexedDB, registrador sobre `TraceBus`, export, verificación, hooks 7–8 | `src/rastro/*` (canonical, id, chain, store, logger, export, verify, hooks) |
| B | **UI / experiencia** | Chat/runtime, panel de bitácora, verificador, demo de alteración, toggle ES/EN, estados, accesibilidad | `index.html`, `verifier.html`, `src/ui/*`, `src/rastro/i18n.js` |
| C | **Conformidad y empaquetado** | Manifiesto, red ≥2 agentes, `links.json`, CORS, runtime vendorizado, segundo origen, `site-actions.js`, Vite, `_headers` | `public/*`, `partner/*`, `vite.config.js`, `package.json`, `site-actions.js` |
| D | **Verificación** | Vectores JCS/cadena/firmas/alteración, E2E de dos orígenes, CI | `tests/*`, configuración de CI |
| E | **P1 / comunicación** | Reporte regulatorio, README bilingüe, issue a la spec, landing con scroll, módulo reutilizable | docs, README, landing |

## 3. Evaluación de criterios

### A favor de dividir

- **Archivos casi disjuntos:** A (`src/rastro/`) y B (`src/ui/`) son separables; C (`public/`, `partner/`) también.
- **Contrato ya redactado:** el formato `rastro-log-v1`, los campos de entrada, las firmas y los stubs `wrapExecute`/`onPeerInteraction` ya están especificados en `prompts/prompt-01-esqueleto.md`. Convertirlo en `docs/CONTRACT.md` tomaría menos de una hora.
- **Plazo:** el cierre es el 11 ene 2027; hay ~5 semanas, aunque con fiestas. Da margen para coordinación.

### En contra de dividir

- **El primer hito es una rebanada vertical cohesiva.** Registrador → export → verificador → demo de alteración comparten el mismo formato de entrada, el mismo canónico y las mismas firmas. Partir A de B obliga a congelar un API que todavía se está descubriendo contra el runtime real.
- **Trabajo exploratorio en el arranque.** La spec es un borrador (0.2/0.3) y el prompt exige releer `HEAD` de la spec y del runtime y adaptarse si cambió. Antes de escribir código hay que verificar hechos, no repartir tareas.
- **Acoplamiento con el runtime vendorizado.** El registrador depende de la forma exacta de los eventos de `TraceBus`; C y A no se pueden dividir limpiamente porque `site-actions.js` y la envoltura de acciones son el punto de unión. Ese descubrimiento se hace mejor en una sola sesión.
- **Equipo de una persona + un revisor.** El handoff define el flujo como «Hack prepara prompts para su agente de código y revisa»; el cuello de botella es la revisión. Tres worktrees multiplican merges y revisión sin liberar tiempo humano.
- **Secuencia ya prevista.** `prompt-01` cubre P0 1–6 y deja interfaces para el `prompt-02` (ítems 7–8). Es una secuencia por diseño, no dos frentes paralelos.
- **No hay esqueleto compartido todavía.** El runtime vendorizado, los dos orígenes, los manifiestos y el `package.json` no existen. Crearlos es parte del propio trabajo del prompt 1; sin ellos, ningún rol puede arrancar.

## 4. Veredicto

**UN SOLO AGENTE** para esta fase.

No es un «no» permanente: la división no compensa mientras el esqueleto, el formato de bitácora y la integración con el runtime no existan y no estén probados. Terminado el prompt 1 (vertical slice funcionando de punta a punta), se puede reevaluar dividir el P1, donde sí hay frentes casi disjuntos: landing/documentación bilingüe, reporte regulatorio y empaquetado/módulo reutilizable.

## 5. Roles

| Rol | Estado | Motivo |
|---|---|---|
| integrador | Activo (esta sesión) | Dueño del contrato, propiedad y revisión; no construye producto |
| frontend | No activado como worktree | La UI se construye junto al núcleo porque depende de sus APIs |
| backend | No activado como worktree | No hay backend real: el «núcleo» es cripto/almacenamiento en navegador |
| qa-devops | No activado como worktree | Tests y CI se escriben junto a cada pieza; no hay paralelismo útil aún |

Una sola sesión cubre A + B + C + D, con revisión del integrador. El rol `integrador` conserva la propiedad de `docs/CONTRACT.md`, `docs/OWNERSHIP.md`, `AGENTS.md` y la revisión.

## 6. Puntos de contacto (los que habría que congelar si se dividiera después)

1. **Forma de los eventos de `TraceBus`** (`phase`, `kind`, `seq`, `wall`, …) → qué consume el registrador.
2. **Esquema de entrada `rastro-log-v1`**: `did`, `seq`, `timestamp`, `what`, `permission`, `dataRef`, `why`, `prev`, `hash`, `signature`.
3. **Forma del export**: `format`, `exportedAt`, `agents[]` con `did`, `publicKey`, `head`, `entries`.
4. **Hooks**: `wrapExecute(execute, context)` y `onPeerInteraction(event)`.
5. **Esquema de IndexedDB**: cadenas por `did:key`, llaves, último `head` visto por el verificador.
6. **Claves i18n** y copy aprobado (sin «inmutable», sin jerga web3).
7. **Registro de acciones**: `wrapExecute` antes de `actions.register(...)`; el bridge llama `entry.execute` directo.

## 7. Qué se resolvería con mocks (si se dividiera)

- **Núcleo ↔ UI:** un export de ejemplo (`rastro-log-v1` íntegro y uno alterado) como fixture permitiría construir el verificador y la demo sin esperar al registrador.
- **Inferencia:** `llm_router.mock: true` ya está previsto y permite probar el sitio sin clave del visitante (aceptado por el maintainer en #54).
- **Datos de negocio:** todo dato de demostración va etiquetado «simulado»; sirve como fixture compartido.
- **Segundo origen:** el origen par con su propia red simulada es en sí un mock de integración.

En el escenario de un solo agente estos mocks siguen siendo útiles como fixtures de test, pero no son necesarios para desbloquear a nadie.

## 8. Riesgos

| Riesgo | Mitigación |
|---|---|
| La spec/runtime cambian durante el reto | Releer `HEAD` antes de codificar (ya exigido por el prompt 1); anotar desviaciones |
| `runtime/` se modifica por accidente | Copia intacta + `LICENSE.txt`; revisar diff del vendor |
| CORS / dos orígenes fallan en integración | Probar localmente `:5173` y `:5174` desde el primer día |
| Alcance P1 se come el núcleo | Priorizar P0 1–5 y 8; 7 con demo mínima (ya definido en el handoff) |
| Entrega del video (<2 min, voz de Francisco) | Es trabajo humano y no depende del código; reservar tiempo de calendario |
| Fiestas de fin de año | Trabajar por hitos cortos: prompt 1, prompt 2, P1 |

## 9. Cómo trabajaría en una sola sesión

1. **Preparar el repo:** `git init` + commit inicial de los documentos; `LICENSE` Apache-2.0.
2. **Verificar la spec:** releer `HEAD` de `cognizant-ai-labs/agentic-web`, la spec y `runtime/`; anotar versión y desviaciones.
3. **Esqueleto conformidad (C):** vendorizar `runtime/` intacto, manifiesto, red de ≥2 agentes, `links.json`, CORS, Vite de dos orígenes, `site-actions.js` con los stubs.
4. **Núcleo (A):** JCS, `did:key`, cadena, firmas, IndexedDB, registrador `TraceBus`, export, verificador; tests de vectores al mismo tiempo.
5. **UI (B):** bitácora, verificador, demo de alteración, toggle ES/EN; estados y accesibilidad.
6. **Integración (D):** partida desde cero, dos orígenes, alteración → rojo, segundo origen registrado; README bilingüe.
7. **Cierre del hito:** informe de revisión con desviaciones y pendientes para el prompt 2 (ítems 7–8).

Sin ramas `agent/<rol>` ni worktrees en esta fase.

---

**Estado:** el 7 dic 2026 se ejecutó el prompt 1 en una sola sesión. Resultado, desviaciones
y pendientes en `docs/reports/integrador.md`.
