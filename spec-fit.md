# Encaje de Rastro con la Minimum Viable Specification for a Worldwide Agentic Web

Documento de trabajo para Francisco Ocampo. Lectura hecha el **18 nov 2026**, hora de Guatemala (GT, UTC-6). No se inscribió nadie, no se publicó nada, no se contactó a nadie y no se gastó nada.

Convención de este archivo: lo citado o parafraseado de una fuente se atribuye. Lo **inferido** se etiqueta así. Lo que se buscó y no aparece se marca **no encontrado**. No se inventan campos de la spec. Lenguaje del pitch: «trazabilidad verificable» / «a prueba de alteraciones» (nunca «inmutable»).

## 1. Versión y fechas

| Dato | Valor | Fuente |
| --- | --- | --- |
| Título | Minimum Viable Specification for a Worldwide Agentic Web | Cabecera del documento |
| Estado | Draft for web implementers and agent system builders | Cabecera |
| Versión en el documento | **MVP Profile 0.2** | Cabecera: `MVP Profile 0.2 \| 6 November 2026 \| Cognizant AI Lab` |
| Fecha impresa en el documento | **6 November 2026** (fecha de calendario; sin zona horaria) | Misma cabecera |
| Último commit que toca el archivo de la spec | `fd872b9221aeb8ff762b75a5badbf84b23c133cc`, autor babakatwork, mensaje: «Update worldwide_agentic_web_mvp_spec.md — Extended definition of agent network, and added mobile apps as an extension idea.» | API de GitHub, `commits?path=docs/worldwide_agentic_web_mvp_spec.md` |
| Fecha de ese commit | 2026-11-10T15:50:31Z = **10 nov 2026, 09:50 hora de Guatemala (GT, UTC-6)** | Campo `commit.author.date` de ese commit |
| Commits del archivo de la spec en `main` | Solo dos: el alta (`a793734`, «Add wwaw mvp spec», 9 nov 2026) y el de 10 nov 2026 citado arriba | Misma API |
| Repositorio al momento de esta lectura | `cognizant-ai-labs/agentic-web`, rama `main`, SHA `a39df2b7376ccf4a0dbe1c7dc411d04189838979` (merge «Add a Connect with OpenRouter sign-in to the AI model settings») | `GET /repos/cognizant-ai-labs/agentic-web` y `/commits?per_page=15` |
| Último push del repo | 2026-11-18T06:18:11Z = **18 nov 2026, 00:18 hora de Guatemala (GT, UTC-6)** | `pushed_at` del repo |
| Licencia del repo | Apache License 2.0 | API del repo |

El README del repositorio avisa: «This repository is actively evolving and its content changes frequently.» La spec es un borrador y puede cambiar durante el reto (también lo señala `extract.md`). La fecha impresa «6 November 2026» **no** se actualizó en el commit del 10 nov 2026; la versión vigente sigue anunciándose como **0.2**.

URLs canónicas:

- Spec (HTML de GitHub): <https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md>
- Spec (raw): <https://raw.githubusercontent.com/cognizant-ai-labs/agentic-web/main/docs/worldwide_agentic_web_mvp_spec.md>
- README del repo: <https://github.com/cognizant-ai-labs/agentic-web/blob/main/README.md>
- Modelo de datos normativo citado por la spec: [Neuro SAN Agent Network HOCON File Reference](https://github.com/cognizant-ai-lab/neuro-san/blob/main/docs/agent_hocon_reference.md)
- Runtime de referencia: [nsDeploy](https://github.com/cognizant-ai-lab/nsdeploy) (org `cognizant-ai-lab`, sin «s»). El runtime copiado en este repo (`skills/agentify-website/runtime/README.md`) declara ser una copia de nsDeploy en el commit `53a787c` (**2026-11-11**, fecha de calendario en ese README) **con ediciones locales** del propio `agentic-web`.

**No encontrado:** un número de versión distinto de 0.2, un changelog formal de la spec, o un esquema JSON normativo publicado *dentro* de `agentic-web` para `agent-manifest.json`.

## 2. Requisitos concretos de conformidad

La sección 1 de la spec define conformidad así: una implementación «MAY use different internal libraries or agent frameworks and it conforms when it produces and consumes the same public artifacts and observable behaviors.» Las palabras **MUST / MUST NOT / SHOULD / SHOULD NOT / MAY** se interpretan según RFC 2119 y RFC 8174.

Tres tesituras mínimas (tabla de la §1): red portable (Neuro SAN HOCON, artefacto resuelto solo-datos), ejecución en el navegador, inferencia enchufable (router por defecto del sitio + BYOK opcional), publicación web (manifiesto, definición de red, peer-link, peer-policy, hosting con CORS) y frontera de confianza (consentimiento, CORS, filtrado de contexto privado, límites de ejecución).

El README del repo, sección «What», traduce eso a cuatro piezas públicas de un sitio agéntico: un `.json` que describe la red, un `runtime` que la ejecuta en el navegador, una interfaz para usuarios y una interfaz para configurar el LLM y las llaves. Debe seguir la spec.

### 2.1 `agent-manifest.json`

Definición (§1): «an agent-site manifest (agent-manifest.json) is a public, machine-readable index of the agent networks published by a site. It identifies each network, its front agent, and the location of its resolved network definition, and may include site-level inference, capability, policy, and deployment metadata.»

Tabla «Minimum Public Files» (§3.3):

> **Resource:** agent-manifest.json
> **Required content:** One or more networks with name, front_man, and hocon; top-site LLM router metadata; peer policy; optional brand, MCP, linking, deployment, action, theme, and coded-tool metadata
> **Hosting rule:** Public GET from the derived site base; CORS enabled for callers

Resolución de un peer (§3.2, pasos «Reference» y «Published network resolution»):

- Una red par se identifica por una URL HTTP o HTTPS «whose final path component is its published network name».
- El runtime toma el camino precedente como base del sitio y pide `agent-manifest.json` de esa base. Ejemplo de la spec: `https://peer.example/agents/transit` identifica la red `transit` listada en `https://peer.example/agents/agent-manifest.json`.
- El runtime «selects the entry whose name exactly matches the requested network. If no exact match exists, it MUST fail rather than select another published network.»
- El valor `hocon` del manifiesto «MAY be a relative path or an absolute HTTP or HTTPS URL». El runtime lo resuelve contra la base, descarga la definición y la valida antes de ejecutarla.
- «HTTPS is required except during local development.»

**No encontrado en la spec:** un esquema JSON formal de `agent-manifest.json` (lista cerrada de claves, tipos, enumeraciones). Los nombres de campo que siguen, fuera de `name`, `front_man` y `hocon` y de las *categorías* opcionales de la tabla §3.3, proceden de los ejemplos del repo y del runtime de referencia, no de una gramática normativa de la spec.

Campos **observados** en los manifiestos de ejemplo (`examples/pizza_restaurant_agentified/agent-manifest.json`, `examples/guesthouse_agentified/agent-manifest.json`, `examples/harbor_tours_agentified/agent-manifest.json`, `examples/sites/pizza_restaurant_website_assistant_static/agent-manifest.json`) y leídos por `skills/agentify-website/runtime/engine.js` / `action-transport.js`:

| Campo observado | Dónde | Qué hace (observado, no norma de la spec) |
| --- | --- | --- |
| `networks[]` | requerido por §3.3 | Cada entrada: `name`, `front_man`, `hocon`. En ejemplos también `description`, `tags`, `sample_queries`. |
| `llm_router` | «top-site LLM router metadata» (§3.3); leído por `selectTopRouter()` | En ejemplos: `base_url`, `mock`, `byok_router`. |
| `peer_policy` | «peer policy» (§3.3); leído por `manifestAllowsPeer()` | En ejemplos: objeto con `mode`, `deny_origins`, `note`. El runtime también acepta el alias `web_policy` (**no encontrado** en la spec ni en los ejemplos). |
| `allowed_peers` | no aparece como clave en la tabla §3.3; sí en el README del repo y en el runtime | Array de orígenes en la raíz del manifiesto (no dentro de `peer_policy`) en todos los ejemplos leídos. |
| `brand` | opcional, §3.3 | Cadena. El runtime la anota al cargar un peer. |
| `agent_mcp` | opcional «MCP», §3.3 | En ejemplos estáticos: `protocol`, `network`, `front_man`, `available: false`, y un `reason` que explica que un facade MCP público requiere un host de aplicación. |
| `theme` | opcional, §3.3 | En ejemplos: `{ "primary": "#…" }`. |
| `linking` | opcional, §3.3 | En ejemplos: `protocol: "nsdeploy-link/v1"`, `exports`, `imports`, `link_updates.mode: "browser-local"`. |
| `deployment` | opcional, §3.3 | En ejemplos estáticos: `mode: "static"`, `self_contained_runtime`, `browser_mock`, `direct_byok`, `direct_mcp_requires_cors`, `public_mcp_facade`. El runtime usa `deployment.mode === "static"` para no intentar un POST a `/_nsdeploy/links`. |
| `actions` | opcional, §3.3 | En ejemplos: `version: 1`, `module` (y a veces `bridge`), `agentTools` (lista de nombres). El cargador exige `actions.version === 1` y un `export function registerActions`. |
| `coded_tools` | opcional «coded-tool metadata», §3.3 | Leído por el runtime (`bundle`, `integrity` / SRI). **No aparece** en los manifiestos de ejemplo estáticos leídos. |

Carga en el sitio propio (`Engine.loadTop`): usa `manifest.networks[0]` (la primera red). Carga de un peer (`Engine.resolveRemote`): busca la entrada cuyo `name` coincide exactamente con el último segmento de la URL; si no hay, falla. Eso coincide con la spec §3.2.

Descubrimiento opcional (§3.3): «A publisher MAY expose site identity and exported-network metadata under `.well-known/nsdeploy/`. These files are not required for this version’s conformance or peer-network execution.» En los ejemplos el directorio es `.well-known/` (sin subcarpeta `nsdeploy/`) y los archivos se llaman `nsdeploy.json` y `nsdeploy-agent.json`, con el mismo contenido que `linking` y `agent_mcp` del manifiesto. La spec también permite un Agent Card A2A en `/.well-known/agent-card.json`; «this version’s nsDeploy loader does not consume that card.»

### 2.2 Formato de red Neuro SAN (HOCON / JSON)

§2: «The canonical representation MUST follow the Neuro SAN Agent Network HOCON File Reference as a working schema for the agent network description. HOCON is the canonical authoring and exchange representation. Because JSON is a valid HOCON serialization, a site MAY publish an equivalent, fully resolved JSON document for browser loading. The published form MUST preserve the Neuro SAN data model and MUST NOT depend on local includes, environment substitutions, or publisher-only file paths that the Neuro SAN HOCON format affords on server systems.»

§2.1, contenido mínimo de la red:

- Identidad y metadatos: «A stable network name, a short description, and the name of its front agent.»
- Definiciones de agentes internos: nombre único dentro de la red, descripción de función, instrucciones si usa LLM, y lista de agentes o herramientas que puede llamar.
- Esquemas de invocación: entradas compatibles con JSON Schema. Las salidas estructuradas SHOULD declarar esquemas.
- Ajustes de modelo: «hints», y «the caller's active router and model policy take precedence when a peer runs in the browser.»
- Reglas de contexto privado: «Private data is separate from chat content and is deny-by-default across agent-site boundaries. A network MUST explicitly name fields that may pass downstream or upstream.»
- Capacidades externas: un agente MAY referenciar otra URL de red publicada o un servidor MCP. El runtime MUST fallar cerrado y «MUST NOT bypass browser security controls.»

§2.2: la definición publicada «MUST be declarative data. Its published instructions and schemas form a public interoperability surface and MUST NOT be treated as a confidentiality mechanism.» Un paquete de coded-tools MAY incluirse, pero «is not part of the minimum portable data profile.»

§3.3, sobre el nombre de archivo: «The reference implementation commonly publishes a resolved network definition as `.network.json`. This filename is a convention, not an interoperability requirement; runtimes use the location declared in the site manifest.»

El ejemplo de la propia spec (§2.2) es un JSON con `metadata.description` y un array `tools` de agentes (`name`, `function.description`, `instructions`, `tools`), donde `tools` puede contener nombres internos, una URL de red par, o un descriptor MCP `{ "url": "…", "tools": ["search"] }`.

Los `.network.json` de ejemplo del repo tienen, además de `metadata` y `tools`, claves como `llm_config`, `max_execution_seconds`, `instructions_prefix`, `aaosa_*`, `cruse`, `link_slots`, `link_labels` y `deployment`. El front agent (`front_man`) está en el **manifiesto**, no como clave de primer nivel en el `.network.json` de pizza (observado). El runtime llama a `network.findFrontMan()` sobre la definición compilada.

Referencia Neuro SAN ([agent_hocon_reference.md](https://github.com/cognizant-ai-lab/neuro-san/blob/main/docs/agent_hocon_reference.md)): `metadata` es «An optional dictionary containing metadata about the agent network. Any metadata is by definition merely informational and non-functional.» Claves documentadas ahí: `description`, `tags`, `sample_queries`. El esquema JSON del mismo proyecto ([agent_hocon_schema.md](https://github.com/cognizant-ai-lab/neuro-san/blob/main/docs/agent_hocon_schema.md)) «is intentionally permissive (`additionalProperties: true` throughout)» y un nombre de clave desconocido «is treated as an unknown extra key» (no se rechaza por typo). Eso aplica al **artefacto de red**, no al manifiesto del sitio.

### 2.3 Peer-link (`links.json`)

§1: «Peer-link metadata maps named references to other published agent-network URLs.»

Tabla §3.3:

> **Resource:** links.json (peer-network link map)
> **Required content:** Publisher-owned default peer-network bindings that map symbolic external-network references in a local network definition to concrete peer-network URLs
> **Hosting rule:** Public GET; browser-local user overrides are stored separately by the caller origin

Ejemplo normativo de la spec:

```json
{
  "version": 1,
  "networks": {
    "local_services": {
      "transit": "https://peer.example/agents/transit"
    }
  }
}
```

«The publisher owns the default peer-network link bindings in the public links.json. A binding supplied at runtime for an unresolved named peer-network reference is caller-owned and MUST NOT modify the publisher’s file. The reference runtime stores such bindings in origin-scoped browser storage and MAY persist them through a dynamic site endpoint; a static deployment does not rewrite the published file.»

En los ejemplos leídos, `links.json` existe pero el mapa interno está vacío (`"pizza_restaurant_website_assistant": {}` y análogos). El runtime (`Engine._loadPublishedLinks`) hace GET de `/links.json` y toma `doc.networks[networkName]`; si falla, devuelve `{}`. Si `deployment.mode === "static"`, no intenta el POST a `/_nsdeploy/links`.

### 2.4 Peer-policy

§1: «peer-policy metadata states which peer origins MAY be contacted.»

La tabla §3.3 exige «peer policy» en el manifiesto, pero **no define** el esquema (nombres de claves, modos, dónde vive la lista de orígenes).

README del repo, sección «Connect to other agent networks»:

> «List that URL in the agent's `tools`, and the partner's origin in `allowed_peers` in your `agent-manifest.json`: unless `peer_policy` is `"open"`, the runtime refuses every other origin. Before anything is sent, the visitor agrees on a card.»

Observado en ejemplos y en `manifestAllowsPeer()` (`engine.js`):

- `allowed_peers` es un **array en la raíz** del manifiesto (orígenes como `"http://localhost:8081"`).
- `peer_policy` es un **objeto**. Valores de `mode` vistos: `"open"` y `"closed"`. El runtime solo trata de forma especial `mode === "open"` (permite cualquier origen `http:`/`https:` salvo los de `deny_origins` o el alias `denied_origins`). Cualquier otro valor, incluido `"closed"`, cae al allow-list de `allowed_peers` más los orígenes que el visitante haya validado en esa sesión (`runtimeAllowedPeers`).
- **No encontrado** en spec, ejemplos ni este runtime un modo llamado `"restricted"`, ni `allowed_peers` anidado dentro de `peer_policy`.

Cada salto adicional «repeats the origin-policy and consent checks» (§3.2). Consentimiento (§3.2): un runtime interactivo MUST identificar origen y propósito y obtener aprobación del usuario antes de cada contacto; cualquier relajación MUST ser elección explícita del usuario. §5: una redirección a otro origen MUST tratarse como un destino nuevo.

### 2.5 CORS y hosting HTTPS estático

La profile «uses ordinary HTTPS hosting, browser security boundaries, CORS, JavaScript modules, JSON Schema, and MCP. It does not require a new transport, a central registry, or a server-side agent runtime» (propósito, cabecera).

- Producción: «Production deployments MUST use HTTPS; loopback HTTP is acceptable for local development» (§3.3).
- Artefactos públicos cruzando orígenes: «the publishing origin MUST permit that retrieval through standard browser cross-origin controls. Public artifact requests MUST NOT include the caller’s private credentials» (§3.4).
- «Cross-origin artifacts MUST be published with appropriate CORS headers» (§3.2, MVP boundary).
- «Conformance does not require a cross-origin deployment. Networks and supporting artifacts MAY be co-bundled or hosted under the caller’s origin, in which case their retrieval does not require CORS» (§3.4).
- «Only public agent artifacts require cross-origin access. Action modules, authentication endpoints, and business operations remain on their owning origin» (§3.3).

Ejemplo concreto de cabeceras: `examples/sites/pizza_restaurant_website_assistant_static/_headers` (Netlify y compatibles) y `.htaccess`. Aplican `Access-Control-Allow-Origin: *` a:

- `/agent-manifest.json`
- el `.network.json`
- `/links.json`
- `/agent-mcp.json`
- `/.well-known/nsdeploy.json` y `/.well-known/nsdeploy-agent.json`

Y un CSP restrictivo a `/runtime/sandbox-worker.js`: `default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'`. `STATIC_HOSTING.md` advierte: no aplicar esas cabeceras CORS a endpoints de negocio; las acciones y el bridge no necesitan CORS porque cargan en su propio origen.

### 2.6 BYOK e inferencia enchufable (§4)

- Un sitio MAY publicar un router y modelo por defecto que funcionen sin llave del visitante («Default inference»).
- «A runtime can conform without offering BYOK when the published default inference path runs the network.»
- Si se ofrece BYOK, «the user MUST be able to select or enter the permitted router base URL, model, and credential, subject to any supported site model policy.»
- Credenciales: «When BYOK is active, the key remains in the caller's browser and is attached only to model requests sent to the selected router. A conforming runtime MUST NOT place it in URLs, manifests, agent network specification, prompts, action arguments, traces, analytics, or peer-site requests.»
- «The top site selects the active default or BYOK router. A loaded peer inherits that router; its manifest cannot replace the router or receive a user key.»
- Opción estática: «A static bundle MAY call a runtime-supported (e.g., OpenAI-compatible) router directly when that router permits browser CORS. When the selected router requires a key, a missing key MUST stop the model call with a clear setup error.»
- El runtime de referencia guarda perfiles BYOK (incluida la credencial) en `localStorage` acotado al origen; el usuario MUST poder borrar esos perfiles.
- Frontera: BYOK «does not isolate the credential from other JavaScript executing on the caller origin. Publishers SHOULD minimize third-party scripts and deploy a restrictive Content Security Policy.»

Los ejemplos publican `llm_router.base_url` y `byok_router` apuntando a `https://api.otari.ai/api/v1`. El runtime de `agentic-web` añade un flujo «Connect with OpenRouter» (commit más reciente del repo, 18 nov 2026).

### 2.7 Runtime en el navegador y protocolo entre sitios

§3: «A conforming runtime MUST be usable from a normal web page and MUST execute the published graph in JavaScript.» El nsDeploy browser runtime es «one reference implementation.»

Comportamiento mínimo (§3.1): parsear y validar (rechazar redes malformadas, referencias duplicadas o faltantes, front agent inválido, definiciones ejecutables no soportadas) antes de cualquier llamada al modelo; bucle de agente (streaming, tool calls, delegación, errores, historia acotada); MCP con aprobación del usuario antes de descubrir o llamar a un tercero; acciones locales del sitio (nombre, propósito, JSON Schema, efecto, handler), validando argumentos y mostrando destino y argumentos antes de una escritura o operación irreversible; reportar resultados con precisión (un timeout tras una escritura MUST reportarse como desenlace desconocido; el runtime MUST NOT repetir por su cuenta esa escritura); límites finitos de profundidad, invocaciones, llamadas remotas, concurrencia y tiempo.

Protocolo peer (§3.2): «It composes internal agent definitions, not remote execution services. The peer's agents run in the caller's browser.» «When a user key is active, it is sent only to that router and never to the peer site.»

Frontera MVP (§3.2): «Conformance does not require downloading or executing publisher-supplied code.» El soporte de coded-tool bundles es opcional; si existe, MUST ejecutarse como código no confiable en un Web Worker aislado, con CSP y, si el manifiesto trae un digest SRI soportado, verificarlo antes. «Cross-origin invocation of site-registered actions is an extension and is not required for MVP conformance.»

Punto de entrada del runtime copiado (`runtime/index.js`): `boot(rootSelector, opts)` crea un `Engine` + `TraceBus`, llama `engine.loadTop()`, monta la UI y expone `window.__nsweb = { engine, trace }`. También devuelve un helper `actions.register`. El sitio de pizza (`examples/pizza_restaurant_agentified/site.js`) arranca con `boot("#agent-app", { originUrl, sandboxWorkerUrl })` y luego envuelve `engine.onActionConfirm`.

### 2.8 Seguridad transversal y comprobaciones de interoperabilidad

§5, puntos que importan a una bitácora:

- Las definiciones de una red par MUST tratarse como entrada no confiable al modelo del llamador (riesgo de manipulación de políticas, filtrado de información, llamadas inseguras).
- Contexto privado MUST NOT pasar de una invocación de red a otra por defecto; solo campos explícitamente nombrados.
- «Fail closed»: si no se puede validar, resolver o autorizar, o se excede un límite, el runtime MUST NOT iniciar o continuar esa invocación ni representarla como exitosa.
- «User-owned writes: The runtime, not the model, owns confirmation.»
- «Observable execution: Implementations SHOULD expose the selected router, contacted origins, agent and tool calls, consent decisions, errors, and action receipts without exposing secrets.»

§6, una implementación es interoperable cuando demuestra, «without publisher-specific integration code»:

1. Publicar una red HOCON de dos agentes y un manifiesto en un host HTTPS ordinario.
2. Cargar y ejecutar esa red en el navegador con el router y modelo por defecto del sitio; si se ofrece BYOK, demostrar también esa vía.
3. Llamar a un agente interno y al menos una capacidad anclada (MCP o una site action local registrada).
4. Tras la aprobación del usuario, cargar una red de nombre exacto desde un **segundo origen** y ejecutarla en el navegador del llamador.
5. Con una llave de usuario activa, mostrar que el segundo sitio nunca la recibe y no puede cambiar el router del llamador.
6. Mostrar que el contexto privado está ausente en el par salvo un campo nombrado y permitido.
7. Detener una red inválida, un ciclo de composición, una petición fuera de presupuesto y un origen denegado, con errores visibles.

§1.1, límite de vida: «Tab-scoped execution: The browser runtime operates for the lifetime of the page. Scheduled, event-driven, background, or durable tasks require a hosted runtime or another service.»

§1.1: el HOCON publicado, «including agent instructions, is public by design.»

## 3. Dónde pueden vivir el registrador, la llave pública y el hash más reciente de la cadena

Pregunta previa: ¿la spec permite campos de extensión?

**Manifiesto (`agent-manifest.json`).** La spec **no dice** de forma explícita que se puedan añadir claves desconocidas, ni que deban rechazarse. Lista contenido requerido y categorías opcionales (§3.3) y afirma que el manifiesto «may include site-level inference, capability, policy, and deployment metadata» (§1). **No encontrado:** un esquema JSON del manifiesto, una cláusula `additionalProperties`, o una convención de prefijo para extensiones. En el runtime de referencia, `fetchManifest()` (`remote.js`) hace `resp.json()` y devuelve el objeto tal cual; el motor **lee** claves conocidas y **no se encontró** código que rechace o elimine claves de primer nivel desconocidas. Eso es comportamiento observado, no una garantía de la spec (**inferido** que un campo extra no rompe este runtime; no es una regla de conformidad).

**Definición de red (HOCON/JSON).** La spec obliga a seguir el modelo Neuro SAN. El esquema de Neuro SAN es deliberadamente permisivo (`additionalProperties: true`) y trata una clave desconocida como extra, no como error. `metadata` es opcional e «informational and non-functional», con claves documentadas `description`, `tags` y `sample_queries`. **Inferido:** una clave adicional dentro de `metadata` (o en la raíz de la red) probablemente no rompe la validación del esquema Neuro SAN. **No encontrado** en la spec ni en Neuro SAN un campo para llave pública, identidad de agente, ni hash de bitácora.

**`links.json`.** Es un mapa de nombres simbólicos a URLs de redes par. Meter ahí una llave o un hash **no encaja** con el propósito declarado. No usarlo para eso.

**`.well-known/`.** Opcional, «discovery metadata only», no requerido para conformidad ni para ejecutar una red par. **No encontrado** un sitio previsto para llaves o hashes de bitácora. Un archivo estático adicional bajo `.well-known/` no está prohibido de forma explícita (**inferido**), pero sigue siendo un artefacto **estático** de sitio (véase el conflicto más abajo).

**Coded-tool metadata (`coded_tools.bundle` / `integrity`).** Es el mecanismo opcional para código portable, no un sitio para publicar una llave o un hash.

Colocación posible, sin inventar que la spec defina estos campos:

1. **Llave pública estable del sitio** (si se generara una vez en desarrollo y se publicara igual para todos los visitantes): lo menos agresivo sería un campo *adicional* en `agent-manifest.json` (categoría no listada; **inferido**, nombre de clave **no encontrado** en la spec) o un dato informativo en `metadata` de la red, o un archivo estático hermano del manifiesto anunciado en la UI. Cualquiera de esas opciones debe etiquetarse como extensión no normativa y comprobarse contra el runtime (y contra futuras versiones de la spec).
2. **Hash más reciente de la cadena y llaves por visitante / por agente generadas en el navegador:** no pueden vivir de forma *fiel y actualizada* dentro de `agent-manifest.json` ni del `.network.json` publicados, porque ambos son artefactos estáticos de sitio, idénticos para todos los visitantes. La spec (§3.3) dice que un despliegue estático «does not rewrite the published file.» El runtime, si `deployment.mode === "static"`, tampoco intenta un endpoint mutable. **Inferido:** el hash cabeza y las llaves generadas en el navegador deben vivir en almacenamiento del origen (la idea ya prevé IndexedDB), exportarse como un documento de bitácora que el verificador pueda pegar o enlazar, y/o mostrarse en la UI. El verificador externo «guarda el último que vio» (HANDOFF) es precisamente el mecanismo que detecta una reescritura completa cuando el sitio no puede actualizar un archivo público.
3. **El registrador (código):** no es un campo del manifiesto. Encaja como *site action* local (módulo declarado en `actions.module`, nombres en `actions.agentTools`, `export function registerActions`), y/o como lógica de página en `site.js` enganchada al runtime. Eso es conforme con «Browser-local capabilities MAY be exposed through runtime-registered site actions» (§2.2) y con el patrón de `examples/pizza_restaurant_agentified/restaurant-actions.js`. Un coded-tool bundle sería otra vía opcional, con aislamiento en Worker y SRI (§3.3, §5); **no encontrado** un ejemplo de bitácora en ese mecanismo.

§7 lista, *fuera* del perfil mínimo, «Versioning integrity and publisher terms»: «Profile fields, hashes, caller pinning, signatures, licensing, attribution, and re-consent when published artifacts change.» También cita como trabajo futuro «identity and reputation». Rastro se acerca a ese hueco de extensión, pero **no** puede presentar hashes, firmas o identidad como campos ya exigidos por el MVP 0.2.

## 4. Cómo llamaría el runtime al registrador (puntos de enganche)

No hay en la spec un hook llamado «logger». Lo que sigue son puntos de extensión **observados** en el runtime de referencia copiado en el repo (nsDeploy `53a787c` + ediciones de `agentic-web`). Cualquier integración que no exija parchear `runtime/` es más segura ante actualizaciones; el propio `runtime/README.md` dice «Copy it into each agentified site, and do not change it there», aunque este repo ya lo edita para `website_*` tools y para que un peer herede el modelo y el tope de pasos del llamador.

### 4.1 Site actions (`website_*`) — vía prevista para que la red invoque lógica del sitio

Patrón oficial de los ejemplos:

1. Declarar `actions.module` y `actions.agentTools` en el manifiesto.
2. Exportar `registerActions(actions)` en ese módulo; cada acción tiene `name`, `description`, `effect` (`read` | `write` | `irreversible`), `inputSchema` y `execute`.
3. `loadActionModule()` (solo en el origen propio) importa el módulo y registra las acciones. El runner, **solo si `ctx.isTop`**, ofrece las de `agentTools` como herramientas `website_<name>`. Las marcadas `irreversible` piden confirmación al visitante; las demás corren al momento.
4. Un peer **no** recibe esas herramientas: «Only the visitor's own site gets these tools, never a partner network» (`runtime/README.md`). El README del repo lo confirma: la red par «gets none of the partner site's own functions».

**Inferido:** el registrador puede exponerse como una o varias site actions (p. ej. anexar una entrada, exportar la bitácora, mostrar el hash cabeza) para que los agentes de *este* sitio las invoquen. Riesgo: el modelo puede olvidar llamarlas. No es un enganche automático.

La invocación cruzada de acciones de otro origen es **extensión**, no requisito MVP (§3.2). `registerRemoteActions()` exige `actions.bridge` y un iframe/popup en el origen dueño.

### 4.2 `TraceBus` — observabilidad ya prevista por el runtime

`runtime/trace.js` es un `EventTarget` que registra cada frontera: compile, llamada al modelo, tool call, fetch de un peer, errores, recibos de acciones, etc. Expone `start` / `update` / `end` / `fail` / `note` y `export()` («HAR for agents»). `boot()` deja el `trace` accesible (`window.__nsweb.trace` y el valor de retorno).

§5 SHOULD «expose the selected router, contacted origins, agent and tool calls, consent decisions, errors, and action receipts without exposing secrets.» El §4 **prohíbe** poner la llave BYOK en traces.

**Inferido:** `site.js` puede suscribirse a `trace` (`addEventListener("event", …)` o envolver `engine.runTurn`) y, en el origen de Rastro, firmar y encadenar una entrada por cada decisión relevante **sin** depender de que el modelo recuerde una herramienta. Este es el enganche más fiable para una bitácora automática en el sitio propio. El `TraceBus` tal cual **no** firma, **no** encadena hashes y **no** persiste en IndexedDB; eso sería código de Rastro alrededor del bus, no una función ya existente.

### 4.3 Otros ganchos observados (más frágiles)

- `Engine.run` / `runTurn` / `streamTurn`: API pública de una conversación. Se puede envolver desde `site.js` tras `boot()`.
- `engine.onActionConfirm`, `engine.onConsent`, `engine.onLinkRequired`: ganchos de UI ya usados por los ejemplos. Útiles para registrar consentimientos y escrituras, no el bucle completo del agente.
- El ejemplo de pizza parchea `network.getAgentSpec` para inyectar estado de la página en las instrucciones. Es un patrón de ejemplo, no un hook documentado por la spec. No hace falta para el registrador.
- `boot()` devuelve `actions.register`, que permite registrar acciones desde `site.js` después de cargar.
- Coded-tool bundle en un Worker aislado: posible para código portable, con SRI. **No encontrado** cómo ese Worker escribiría en el IndexedDB de la página; la comunicación tendría que ser por mensajes (**inferido** y no demostrado aquí).
- MCP: una herramienta MCP podría ser un registrador, pero los ejemplos estáticos declaran `agent_mcp.available: false` porque «a public MCP facade requires an application host», y un MCP de terceros exigiría CORS, consentimiento y, en la práctica, un servidor. Choca con «sin backend» y «sin terceros obligatorios».

### 4.4 Qué ocurre si otra web carga la red de Rastro como par

El runtime del **llamador** descarga manifiesto + definición y ejecuta esos agentes en el navegador del visitante, con el router del llamador. No ejecuta el `site.js` de Rastro. No ofrece `website_*` de Rastro al peer (`isTop === false`). Por tanto, un registrador implementado solo como site action o como listener en el `site.js` de Rastro **no corre** en ese escenario. Lo que sí viaja es la definición de datos (y, si se añadió, una llave pública *estable* en un artefacto estático). Un registrador reutilizable en el *llamador* (herramienta compartida) podría escuchar el `TraceBus` local, que sí emite `remote_fetch` / `remote_call` al componer un par (**inferido**).

## 5. Conflictos y restricciones para la idea

1. **El manifiesto y el `.network.json` son estáticos.** No se pueden actualizar en caliente con el hash cabeza de una cadena que crece en el navegador, ni con una llave generada por visitante. Conflicto directo con «el sitio publica el hash más reciente junto al manifiesto» y con «cada agente genera su identidad en el navegador y publica su llave pública en su manifiesto», si «manifiesto» significa el `agent-manifest.json` público del sitio. Un despliegue estático «does not rewrite the published file» (§3.3).

2. **Ejecución acotada a la pestaña** (§1.1). El runtime no es un proceso durable. La persistencia de la bitácora tiene que ser del origen (IndexedDB u otra storage del navegador) o un archivo exportado por la persona. Borrar el almacenamiento del origen borra la bitácora local: por eso el pitch habla de *detección* (trazabilidad verificable / a prueba de alteraciones), no de que el dato no se pueda borrar.

3. **El registrador como acción del sitio no viaja con la red** cuando otro origen la carga (véase §4.4). «Conformance does not require downloading or executing publisher-supplied code» (§3.2).

4. **Secretos fuera de la bitácora, de los traces y de los artefactos públicos.** MUST NOT colocar la credencial BYOK en manifiestos, definición de red, prompts, argumentos de acciones, traces, analítica ni peticiones a un par (§4). §5: observabilidad sin exponer secretos. El contexto privado es deny-by-default. Las instrucciones publicadas son públicas por diseño (§1.1). La bitácora debe guardar referencia o hash del dato, no el dato privado (ya está en la idea) y nunca una llave de inferencia.

5. **Confirmación y efectos.** El runtime, no el modelo, es dueño de la confirmación de escrituras (§5). Si anexar a la bitácora se modela como `write` o `irreversible`, puede exigir diálogo; si se hace en silencio desde `TraceBus` en el origen propio, no pasa por `website_*`. Hay que no presentar como «verificado» un desenlace desconocido (timeouts).

6. **Interoperabilidad §6.** Además del registrador, un envío conforme debe: red de al menos dos agentes, manifiesto, HTTPS, router por defecto *o* (si no hay default que funcione) un camino BYOK claro al faltar la llave, una capacidad anclada (la propia bitácora como site action puede cumplir este punto, **inferido**), y una demostración de cargar una red de un **segundo origen**. Un sitio solo-demo en un único origen no cubre el punto 4 de la §6.

7. **Inferencia por defecto sin backend.** El camino default implica un router que funcione sin llave del visitante, o asumir el costo (p. ej. Otari, que el reto menciona). Un sitio 100 % estático sin ese endpoint solo puede ofrecer BYOK directo con CORS (§4). No es un conflicto con la idea, sí una decisión de alcance.

8. **Hashes, firmas e identidad no son parte del MVP.** Están nombrados como extensión / trabajo futuro (§7). Usarlos es lícito como aporte, no como campo «oficial».

9. **`did:key`, Ed25519 y JSON canónico: no encontrados en la spec.** El runtime incluye `web-crypto.js` con `randomUuid` y `sha256Hex` (y un fallback de SHA-256); **no encontrado** en ese archivo soporte de Ed25519 ni de `did:key`. La viabilidad de Ed25519 vía WebCrypto queda fuera de este documento (depende del navegador, no de la spec).

10. **Parchear el runtime.** Posible (el propio repo del reto ya lo hace) pero frágil. Preferible enganchar desde `site.js` + site actions + `TraceBus`.

11. **CSP y scripts de terceros.** §4 SHOULD minimizar scripts de terceros y usar CSP restrictiva, sobre todo si hay BYOK en `localStorage`. Encaja con «sin dependencias de terceros».

## 6. Preguntas abiertas

1. ¿Una clave de extensión en `agent-manifest.json` (p. ej. un bloque informativo de trazabilidad) será tolerada por runtimes distintos del de referencia y por versiones futuras de la spec 0.2? Hoy **no está especificado**.
2. Si la identidad se genera en el navegador de cada visitante, ¿qué se publica en el artefacto estático del sitio? ¿Una llave de *sitio* (estable) más llaves de sesión dentro del documento exportado de la bitácora? La spec no resuelve esto.
3. ¿Cómo se «publica» el hash cabeza en un host estático de forma que un verificador externo lo pueda reconsultar más tarde, sin backend? ¿Basta el archivo exportado + el registro que guarda el verificador?
4. ¿El registrador debe funcionar solo en el origen de Rastro, o también cuando otra web carga la red de Rastro como par? Lo segundo no sale «gratis» con site actions.
5. ¿Hay que demostrar el punto §6 de un segundo origen en la demo (p. ej. una red mínima hermana, o enlazar un ejemplo oficial), o se considera suficiente documentarlo?
6. ¿Habrá inferencia por defecto (Otari u otro router financiado) o solo BYOK? Condiciona el check §6.2.
7. ¿Se considera aceptable, para el jurado, una bitácora automática enganchada a `TraceBus` (el runtime es dueño del registro) en lugar de una herramienta que el agente «decide» llamar?
8. ¿Cuál es el esquema formal de `peer_policy` (¿`mode` es un enum cerrado? ¿`allowed_peers` es normativo en la raíz)? Hoy solo hay ejemplos + runtime.
9. ¿Cambiará la spec 0.2 antes del cierre (lun 11 ene 2027, 10:00 hora de Guatemala (GT, UTC-6))? El repo sigue recibiendo commits.
10. Soporte real de Ed25519 en WebCrypto en los navegadores que se quieran demostrar: **no encontrado** en la spec; hay que verificarlo aparte.

## 7. Esqueleto mínimo de un sitio conforme

Basado en los ejemplos estáticos del repo (en particular `examples/sites/pizza_restaurant_website_assistant_static/` y `examples/pizza_restaurant_agentified/`), no en un árbol oficial único. Los nombres entre corchetes angulares son convenciones. Lo marcado **inferido** es específico de Rastro y no lo exige la spec.

```
/
├── index.html                          # interfaz (usuarios +, según README, ajuste de LLM/llaves)
├── agent-manifest.json                 # requerido (§3.3): networks[].name/front_man/hocon, llm_router, peer_policy
├── <nombre_red>.network.json           # definición resuelta Neuro SAN (ubicación = manifiesto.hocon)
├── links.json                          # mapa peer-link (§3.3); puede tener networks.<nombre>: {}
├── agent-mcp.json                      # presente en todos los ejemplos; no exigido por nombre en la tabla §3.3
├── site.js                             # arranque: boot() del runtime; enganches de página
├── site-actions.js                     # registerActions(...) si hay acciones locales
├── _headers                            # CORS de artefactos públicos (Netlify y compatibles)
├── .htaccess                           # equivalente Apache (opcional, según el host)
├── favicon.svg                         # opcional
├── styles.css / theme.css, theme.json  # opcional (categoría theme)
├── .well-known/                        # opcional (§3.3)
│   ├── nsdeploy.json
│   └── nsdeploy-agent.json
├── bridge/                             # opcional; necesario solo si otros orígenes deben invocar acciones de este sitio (extensión)
│   ├── action-bridge.html
│   └── agent-manifest.json
├── runtime/                            # runtime JS de referencia (copia; no hace falta modificarlo)
│   ├── index.js                        # export boot, Engine, TraceBus, …
│   ├── engine.js
│   ├── trace.js
│   ├── actions.js
│   ├── sandbox-worker.js               # servir con el CSP indicado en _headers
│   └── …                               # resto del bundle
└── rastro/                             # inferido (no está en la spec)
    ├── logger.js                       # firmar, encadenar, persistir en IndexedDB
    ├── verifier.js                     # UI/lógica verde-rojo
    └── demo-alter.js                   # demo de alteración en vivo
```

Cabeceras CORS mínimas a repetir (añadir las de cualquier artefacto público extra, p. ej. un export estático, si se publica uno): `agent-manifest.json`, el `.network.json`, `links.json`, y si se sirven, `agent-mcp.json` y los `.well-known/`. HTTPS en producción. Sin credenciales en los GET públicos.

Un `agent-manifest.json` mínimo *conforme a la tabla §3.3* tendría, como esqueleto (valores ilustrativos, no prescriptivos; no se añaden aquí campos de Rastro porque no están en la spec):

```json
{
  "networks": [
    {
      "name": "<nombre_red>",
      "front_man": "<agente_de_entrada>",
      "hocon": "./<nombre_red>.network.json"
    }
  ],
  "llm_router": {
    "base_url": "<router_por_defecto_o_vacio_con_error_claro>",
    "mock": false,
    "byok_router": "<router_compatible_con_CORS_del_navegador>"
  },
  "allowed_peers": [],
  "peer_policy": {
    "mode": "closed",
    "deny_origins": []
  },
  "deployment": {
    "mode": "static",
    "self_contained_runtime": true,
    "direct_byok": true
  },
  "actions": {
    "version": 1,
    "module": "./site-actions.js",
    "agentTools": []
  }
}
```

`allowed_peers`, la forma exacta de `peer_policy`, `deployment` y `actions` son los observados en ejemplos/runtime, no un esquema impreso en la spec. La red referida debe tener al menos dos agentes (§6), ser JSON (o HOCON) resuelto, sin includes ni sustituciones de entorno, y declarar el front agent de forma coherente con `front_man`.

---

Fuentes abiertas en esta lectura (18 nov 2026): spec 0.2 en `main` (raw), README y ejemplos citados del mismo repo, `skills/agentify-website/runtime/{README.md,index.js,engine.js,remote.js,trace.js,actions.js,action-transport.js,runner.js,web-crypto.js}`, `STATIC_HOSTING.md` y `_headers` del ejemplo estático, referencia y esquema HOCON de Neuro SAN, API de GitHub para fechas de commit. Nada de esto se publicó ni se modificó en origen.

---

## Revisión 22 nov 2026

Lectura de seguimiento para Francisco Ocampo. Hecha el **22 nov 2026**, hora de Guatemala (GT, UTC-6). Se releyó el repo `cognizant-ai-labs/agentic-web` (clon en `/workspace/tmp-agentic-web`, rama `main`), la spec, el runtime, los ejemplos, issues y discussions públicas, y las reglas/overview/updates de Devpost (`https://cognizant-agenticweb.devpost.com/` y `/rules`). No se inscribió nadie, no se publicó nada, no se contactó a nadie y no se gastó nada. No se modificó `HANDOFF.md`. Convención igual que arriba: lo **inferido** y lo **no encontrado** se etiquetan; no se inventan campos; lenguaje del pitch: «trazabilidad verificable» / «a prueba de alteraciones» (nunca «inmutable»).

### Versión y estado del repo

| Dato | Valor | Fuente |
| --- | --- | --- |
| Versión impresa en la spec | **MVP Profile 0.3** | Cabecera de `docs/worldwide_agentic_web_mvp_spec.md` en `HEAD` |
| Fecha impresa en el documento | **18 November 2026** (fecha de calendario; sin zona horaria) | Misma cabecera |
| Único commit de la spec posterior al `fd872b9` (10 nov) | `a0ceda34e4f2e653223e13e63282abc9b60eaf7c`, autor Olivier Francon (`ofrancon`), mensaje: «#41 Fix broken links and typos in spec» (PR #47, cierra el issue #41) | `git log` sobre ese archivo |
| Fecha de ese commit | 2026-11-18T19:32:01-08:00 = **18 nov 2026, 21:32 hora de Guatemala (GT, UTC-6)** | `commit.author.date` |
| Diff frente a `fd872b9` | 5 líneas insertadas, 5 borradas: sube el número de versión 0.2→0.3 y la fecha 6→18 November 2026; sustituye dos enlaces rotos a un SharePoint privado por el [HOCON reference de Neuro SAN](https://github.com/cognizant-ai-lab/neuro-san/blob/main/docs/agent_hocon_reference.md) y por `docs/providers/providers.md`; corrige «MAYautomate» → «MAY automate» y un «Result return: Result return:» duplicado. **Ningún cambio normativo** en manifiestos, TraceBus, peer-link/peer-policy, site actions, identidad/firmas, carga entre orígenes, BYOK ni inferencia por defecto | `git diff fd872b9 HEAD -- docs/worldwide_agentic_web_mvp_spec.md` |
| Confirmación oficial | En la discussion pública [#54](https://github.com/cognizant-ai-labs/agentic-web/discussions/54) (respuesta de `ofrancon`, 20 nov 2026), el Stage One acepta **0.2 o 0.3**: «they are technically the same… should be version 0.2.1, really» | Discussion #54 |
| `HEAD` de `main` en esta lectura | `e34299792cb85f6eb27fed896fdedf65880b458b` (merge PR #67, «Add Spare Hours to agentic_websites.md») | `git rev-parse HEAD` |
| Último push del repo | 2026-11-22T04:37:17Z = **21 nov 2026, 22:37 hora de Guatemala (GT, UTC-6)** | `pushed_at` de la API de GitHub |
| Licencia del repo | Apache License 2.0 (sin cambio) | API del repo |
| Runtime de referencia en este repo | Sigue siendo copia de nsDeploy en el commit `53a787c` (11 nov 2026) **con ediciones locales**, ahora documentadas en `skills/agentify-website/runtime/README.md` (tools `website_*` y modelo/paso del visitante para redes de pares). No hay carpeta `runtime/` en la raíz; el runtime canónico del skill está en `skills/agentify-website/runtime/` y se copia a los ejemplos | README del runtime en `HEAD` |

El README del repositorio sigue avisando que el contenido cambia con frecuencia. La fecha impresa «18 November 2026» y el rótulo 0.3 aparecen solo en el commit de typos/enlaces; no hay changelog formal nuevo. **No encontrado:** un esquema JSON normativo de `agent-manifest.json` publicado dentro de `agentic-web`; un hook oficial documentado tipo `engine.addCheck` (el issue #32 sigue abierto, sin respuesta del equipo).

### Commits desde el 10 nov 2026 que tocan spec, runtime o ejemplos

Baseline ya leído el 18 nov: último commit de la spec `fd872b9` (10 nov 2026, 09:50 GT); `HEAD` de aquella lectura `a39df2b` (merge «Connect with OpenRouter», push **18 nov 2026, 00:18 GT**).

Commits **posteriores a `fd872b9`** con cambios propios en esos paths (hora de Guatemala). Los merges que no aportan diff propio se omiten. Tras `a39df2b` se marcan con **(nuevo desde la lectura del 18 nov)**.

**Spec (1 commit):**

- `a0ceda3` — 18 nov 2026, 21:32 GT — typos y enlaces; bump 0.2→0.3 **(nuevo desde la lectura del 18 nov)**

**Runtime y/o ejemplos (posteriores a `fd872b9`; el de las 17:18 PT del 10 nov ya era anterior al cierre de aquella lectura de la spec, se incluye por la consigna «desde el 10 nov»):**

- `1a206ad` — 10 nov 2026, 19:18 GT — widget de pedidos de pizza
- `9a30e03` — 10 nov 2026, 22:37 GT — empaquetar el runtime en el skill
- `c866511` — 10 nov 2026, 23:00 GT — archivos de descubrimiento
- `006674b` — 11 nov 2026, 10:40 GT — refresco del runtime; Enter ya no confirma acciones
- `043b7eb` / `0a8aceb` — 11 nov 2026, 10:40 GT — sitio guesthouse plano y agentificado
- `d4905e6` — 11 nov 2026, 17:30 GT — README: por qué el runtime es copia editada de nsDeploy
- `65a89a7` / `0b3204c` / `3119a8d` — 11 nov 2026, 20:16–00:25 GT (el último: 12 nov, 00:25 GT) — limpieza del ejemplo pizza / CRUSE
- `04f600a` / `a0ce046` — 12 nov 2026, 12:04 GT — Otari alojado como default en ejemplos y skill
- `1fc5267` — 12 nov 2026, 13:55 GT — que sitios agentificados llamen las redes de otros
- `45349a0` — 12 nov 2026, 13:59 GT — Otari en tours + cómo enlazar
- `ccb98da` / `4679721` — 12 nov 2026, 14:08 y 20:14 GT — runtime actualizado a nsDeploy `53a787c`
- `0fadd44` — 13 nov 2026, 18:17 GT — Otari en el panel de modelos
- `d955a64` — 13 nov 2026, 18:35 GT — modelo por defecto `alibaba/qwen3.8-flash`
- `a65aa2f` — 13 nov 2026, 20:20 GT — reglas de cada tool en la descripción de la acción
- `f682f7e` — 14 nov 2026, 02:18 GT — enlace guesthouse, tour y pizza
- `63a1b15` — 16 nov 2026, 14:09 GT — arreglo de tool calls de Gemini
- `44e756b` — 17 nov 2026, 01:52 GT — Connect with OpenRouter en ajustes
- `7ee54a3` — 17 nov 2026, 12:52 GT — claves Otari EU al gateway EU
- `997c4fb` — 17 nov 2026, 16:06 GT — Connect with OpenRouter junto a Save and start (este es el contenido de `a39df2b`, ya visto el 18 nov)
- `5aa6617` — 18 nov 2026, 15:16 GT — restyle de ejemplos y se quita la caja de chat **(nuevo)**
- `15f6649` — 18 nov 2026, 16:01 GT — copia del runtime actualizado al sitio pizza de Marrow Point **(nuevo)**
- `b96c308` — 18 nov 2026, 03:00 GT (autor 01:00-08:00) — que los pares respondan con lecturas compartidas propias **(nuevo)**
- `41e24ab` — 18 nov 2026, 11:37 GT — que el guesthouse reserve un tour y pida pizza por ventanas del par **(nuevo)**
- `103a9cd` — 18 nov 2026, 18:55 GT — mostrar la dirección de cada par en «Agents working for you» **(nuevo)**
- `e550376` — 18 nov 2026, 18:56 GT — listar las acciones de la página bajo «website actions connected» **(nuevo)**

Después del 18 nov 21:32 GT **no hay más commits** en spec, runtime ni ejemplos: los merges del 19–21 nov (p. ej. `e342997` del 21 nov, 22:37 GT) solo añaden sitios de participantes a `docs/agentic_websites.md`.

### Efecto sobre el alcance de Rastro

- **Manifiesto / claves de extensión:** el texto normativo de §3.3 no cambió. Lo que sí cambia el entendimiento práctico: en #54 `ofrancon` afirma que un sitio **puede** publicar metadatos extra en archivos `/.well-known/` y/o como campos adicionales de `agent-manifest.json`, y que un validador **no debe** rechazar campos desconocidos. Eso respalda una clave opcional tipo `x-rastro` en el manifiesto (P1 del HANDOFF), **sin** poner ahí la llave pública ni el hash cabeza (un sitio estático sigue sin poder actualizarlos).
- **TraceBus / ganchos de traza:** sin cambio de API. `TraceBus` sigue en `skills/agentify-website/runtime/trace.js` (`class TraceBus extends EventTarget`), evento `"event"`, métodos `start` / `update` / `end` / `fail` / `note` / `export`. `boot()` (`index.js`) crea el bus, lo pasa al `Engine` y lo devuelve; también lo expone en `window.__nsweb = { engine, trace }`. El registrador puede suscribirse **después** de `boot()` con `trace.addEventListener("event", …)` sin tocar `runtime/`.
- **Peer-link / peer-policy:** sin cambio en la spec. El runtime sigue con `manifestAllowsPeer()` en `engine.js` (aprox. líneas 74–87): `peer_policy.mode === "open"` (con `deny_origins` / `denied_origins`) o allow-list `allowed_peers` más `runtimeAllowedPeers`. **Nuevo contexto (no es cambio de API):** el issue abierto [#63](https://github.com/cognizant-ai-labs/agentic-web/issues/63) (21 nov) documenta que un enlace no vinculado elegido por el visitante puede acabar en un origen excluido por una política `closed`, y que los redirects de MCP no revalidan el origen. El control de permisos de Rastro (ítem 8) **no debería fiarse solo** de `manifestAllowsPeer`.
- **Site actions:** sin cambio en la spec. En runtime/ejemplos, lo nuevo desde el 18 nov refuerza el puente entre orígenes: lecturas compartidas del par, escrituras en la ventana del par (`nsdeploy-actions-v1` en `action-transport.js`), listado de acciones y origen del par en la UI. Eso ayuda a la demo de dos orígenes (ítems 5 y 7); no añade un API de recibos firmados.
- **Identidad / firmas (§7):** sigue siendo trabajo futuro. §7 no cambió: «identity and reputation» y «signatures» aparecen como oportunidades de la comunidad, no como requisito del perfil mínimo. No hay API de `did:key` ni Ed25519 en el runtime (el `web-crypto.js` del runtime no cubre ese uso). La discussion [#62](https://github.com/cognizant-ai-labs/agentic-web/discussions/62) (Tacit, 21 nov) es otra extensión fuera de perfil que también firma recibos; no es parte de la spec.
- **Carga entre orígenes (§6 / §3.2):** el texto normativo no cambió. El runtime sigue cargando solo la definición de datos del par (`resolveRemote` en `engine.js`, aprox. 401–441) y registra acciones remotas vía puente, no el runtime del par. La frase en `action-transport.js` línea 14 se mantiene: «Executable action adapters must run on their own origin.»
- **BYOK / inferencia por defecto:** la spec §4 no cambió. En #54, `ofrancon` confirma que un sitio puede pagar un router por defecto y que usar `llm_router.mock: true` para reenviar a un modelo real financiado por el publicador es «totally acceptable» (aunque «a bit misleading»). El PR abierto [#55](https://github.com/cognizant-ai-labs/agentic-web/pull/55) (20 nov) propone un campo `llm_router.publisher_funded`; **aún no está en `main`**. La llave BYOK sigue sin deber entrar en trazas ni en la bitácora.

### Factibilidad del ítem 7 (testigos entre pares / recibos firmados)

**Factible sin parchear `runtime/`**, con un límite claro: el otro origen solo puede firmar y guardar un recibo si también publica código de Rastro (o una acción puente compatible). Un par arbitrario no Rastro no puede firmar en su origen, porque el runtime del llamador solo carga su definición de datos.

Puntos de enganche concretos (rutas relativas al runtime del skill, `skills/agentify-website/runtime/`):

- Detectar la interacción en el origen de Rastro: suscripción a `TraceBus` (`trace.js`; p. ej. spans `remote_fetch`, notas de `consent`) tras `boot()` en `index.js` (retorno `{ engine, trace }` y `window.__nsweb`).
- El fetch-and-run del par: `Engine.resolveRemote` en `engine.js` (aprox. 401–441) y, después, `session.invoke`. No son API públicas documentadas (el issue [#32](https://github.com/cognizant-ai-labs/agentic-web/issues/32), abierto el 16 nov, pide precisamente `beforePeerRuns` / `beforePeerRequest` / `afterPeerAnswer` y sigue sin hook oficial). Se pueden envolver **después de `boot()`** sobre esa instancia, como hace Agent Customs, sin editar los archivos de `runtime/`; es frágil ante un refactor.
- Intercambio auténtico en el origen del par (donde vive su `did:key`): el puente de acciones `ActionBridgeClient` / `serveActionBridge` / `registerRemoteActions` en `action-transport.js` (protocolo `nsdeploy-actions-v1`, `postMessage` + `MessageChannel`). Las lecturas corren en un iframe del origen del par; las escrituras, en una ventana del par donde el visitante confirma. Si ambos orígenes exponen una site action tipo «emitir/guardar recibo» (`availability: "bridge"`, `callerOrigins` con el origen de Rastro), cada lado puede firmar en su origen y devolver el recibo. Eso encaja con la regla de que los adaptadores ejecutables solo corren en su propio origen.
- **No encontrado** un canal de recibos o firmas en el runtime actual. No conviene reutilizar el protocolo `nsdeploy-actions-v1` para otros tipos de mensaje: habría que extender el runtime.

La demo prevista (reescribir la bitácora de A y mostrar que el recibo guardado en B lo delata) requiere **dos orígenes con el módulo de Rastro**, no un par cualquiera. El verificador puede usar esos recibos además del «último hash visto» local. Eso no hace la bitácora «inmutable»: el dueño puede borrar su almacenamiento; lo que se garantiza es la detección de una reescritura.

### Factibilidad del ítem 8 (control de permisos / guardia de acciones)

**Factible sin parchear `runtime/`**, como envoltura en el origen de Rastro. Hay que envolver en **dos capas**, no solo en `ActionRegistry.execute`, porque el puente entrante no pasa por ahí.

Puntos de enganche:

1. **Registro de acciones del sitio (estable, recomendado como base):** el módulo propio exporta `registerActions` y se carga con `loadActionModule` (`action-transport.js`, aprox. 12–22). `ActionRegistry.register` (`actions.js`, aprox. 70–86) acepta la función `execute`. Envolver `definition.execute` *antes* de registrar cubre tanto la página principal como el puente: `serveActionBridge` (`action-transport.js`, aprox. 225) llama `entry.execute(...)` **directamente**, después de comprobar `callerOrigins` y de la confirmación del visitante, y **no** pasa por `ActionRegistry.execute`. Si la guardia no envuelve aquí, no verá las acciones que un par pide a Rastro.
2. **Ejecución en el llamador (complemento tras `boot()`):** `ActionRegistry.execute` (`actions.js`, aprox. 133–157) es el cuello de botella de (a) tools `website_*` en `runner.js` (aprox. 366–377) y (b) envíos CRUSE en `Engine.submitActions` (`engine.js`, aprox. 469–476). `boot()` además devuelve `actions.register` (`index.js`, aprox. 112–119). Envolver `engine.actions.execute` (y, si hace falta, `engine.onActionConfirm`) en la instancia ya creada permite denegar *antes* de enviar una acción remota por el puente, consultar peer-policy + política local, y registrar el intento negado (qué, quién, regla, motivo).
3. **Lo que esta envoltura no cubre sola:** tools MCP (`Engine.resolveMcp`, `client.callTool`) y coded tools del sandbox (`runner.js`, kind `"coded"`). Tampoco sustituye los huecos de peer-policy del issue #63. Para esos puntos solo hay envolturas internas no documentadas (`engine._compile`, `engine.runTurn`, `engine.resolveRemote`, etc.; issue #32). Usarlas es posible sin editar archivos de `runtime/`, pero es frágil. El HANDOFF pide la guardia sobre site actions/herramientas o una capa propia: con las capas 1 y 2 eso se cumple.

El runtime ya pide confirmación del visitante para acciones irreversibles (y, en el puente, para escrituras). Eso es consentimiento de UI, no la política de Rastro. La guardia debe correr **antes** de `entry.execute` y puede denegar aunque el visitante hubiera confirmado, o antes de mostrar el diálogo, según se diseñe.

Nota de alcance (no cambia la regla del HANDOFF de no parchear `runtime/`): en #54 `ofrancon` dice que se puede «write your own runtime or edit a copy of an example one». El reto lo permite; Rastro, por decisión propia, sigue envolviendo por fuera.

### Reglas de Devpost (revisión 22 nov 2026)

- **Periodo de envío (Official Rules §1):** miércoles **11 nov 2026, 20:00 hora del Pacífico** = **11 nov 2026, 22:00 GT**, hasta lunes **11 ene 2027, 08:00 hora del Pacífico** = **11 ene 2027, 10:00 GT**. El overview coincide (8:00 am PST / 16:00 UTC / «January 11 at 11:00am EST»). El periodo **ya está abierto** desde el 11 nov. El 23 dic nunca fue una fecha de las reglas; era calendario interno de Francisco, ya cambiado.
- **¿Se puede escribir código ahora?** Sí. Rules §4 «New & Existing»: el proyecto debe ser **nuevo** o, si existía antes del periodo, debe haberse **actualizado de forma significativa después del inicio** (11 nov 2026, 22:00 GT), y hay que explicar esa actualización. **No encontrado** un veto a código escrito antes de otra fecha, ni una obligación de empezar solo el 23 dic. Como Rastro aún no tiene código, empezar ahora queda dentro del periodo. Una update de Devpost (~16 nov, office hour del 19 nov, 09:00–10:00 PT = 11:00–12:00 GT) dice que **ya había envíos**; eso confirma que programar y entregar durante este periodo está permitido.
- **Licencia / open source:** las Official Rules no nombran una licencia SPDX obligatoria (MIT, Apache, etc.) ni exigen un repo de GitHub. Exigen obra original, titularidad, respetar licencias de cualquier software abierto que se use, y que si se parte de open source se «enhance and build upon» ese producto (apartado Intellectual Property de §4). El overview de Devpost sí dice que «Everything you build is open source» y que hay que construir un «working open agentic website». **Inferido:** el proyecto debe publicarse como open source para el envío; al copiar el runtime (Apache 2.0) hay que cumplir esa licencia. **No encontrado** en las reglas un campo obligatorio «URL del repositorio».
- **Requisitos de entrega:** URL pública con `.json` conforme, un `runtime` que ejecute la red en el navegador, interfaz de uso, interfaz opcional de LLM/claves; descripción en texto; video < 2 min en YouTube con Francisco explicando (el overview insiste en que no sea generado por IA; las Official Rules dicen «should include the Entrant explaining the Project»); capturas. Materiales en inglés o con traducción al inglés. Otari: correo de la cuenta + una frase de feedback, si se usa. Herramientas extra compartidas con la comunidad pueden contar en «Potential Impact».
- **Updates recientes en Devpost (sin inscribirse ni comentar):** office hour del 19 nov (se grabaría y publicaría); entrada del ~19 nov que enlaza el blog de Cognizant sobre negociación entre agentes (`https://www.cognizant.com/us/en/ai-lab/blog/ai-agent-negotiation-open-agentic-web`). Ninguna de las dos cambia fechas, licencias ni el alcance técnico de Rastro.
- Sigue aplicando: no inscribir, no gastar, no publicar y no contactar a nadie sin el OK explícito de Francisco. Inscribirse hace falta para **entregar**, no para empezar a programar.

### Veredicto

**Sí se puede empezar a programar ahora.** El periodo de envío está abierto desde el 11 nov 2026, 22:00 GT; las reglas no exigen esperar al 23 dic; la spec vigente es 0.3, técnicamente igual que la 0.2 ya leída; los ítems 7 y 8 del HANDOFF son factibles con el runtime actual sin parchearlo, con los ganchos y el límite del par no Rastro descritos arriba.

Pendientes que no bloquean las reglas del reto, pero sí el primer prompt/repo:

- El **nombre no está confirmado** (sigue siendo nombre de trabajo «Rastro»; hay que comprobar GitHub/dominio/Devpost antes de fijarlo, porque irá en el repo y en el manifiesto).
- Francisco **no está inscrito** aún; no inscribirse sin su OK. Se puede escribir código antes de inscribirse.
- El repo de la spec sigue moviéndose: conviene volver a mirar `main` antes de cada hito de código, y de nuevo cerca de la entrega (han prometido un script de validación antes del cierre; aún **no encontrado** en el repo).
