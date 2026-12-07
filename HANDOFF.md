# HANDOFF — Rastro · Open Agentic Web Challenge

Creado por Hack el 18 nov 2026. Fuente del reto: `extract.md` (misma carpeta) y `/workspace/hackathon-scout/discovery-2026-11-17.md`.

## Estado y calendario
- Alcance ampliado el 22 nov 2026 (aprobado por Francisco): testigos entre pares y control de permisos entran al núcleo. Concordium Trusted Agents: skip. Colosseum Eternal: en el radar para después del 11 ene.
- Estado: **enfoque principal de Francisco desde el 18 nov 2026.** El 30 nov 2026 se dejó un compromiso anterior; Rastro es ahora el foco principal (Remesas va avanzado). No inscrito. Sin código.
- Ya no se espera al 23 dic: se trabaja en cuanto Francisco escriba. Cierre Devpost: **lun 11 ene 2027 10:00 GT**.
- Siguen las reglas: Rastro prepara prompts para su agente de código y revisa; nada de inscribir, gastar, publicar ni contactar a nadie sin el OK explícito de Francisco.
- Lectura de la spec hecha (18 nov): ver `spec-fit.md`.

## Reto (resumen)
- Devpost, Cognizant + MIT NANDA + Mozilla + AWS. Online, Guatemala elegible. Premios US$5k/3k/2k (+ créditos Otari).
- Construir un sitio web agéntico **open source** conforme a la *Minimum Viable Specification for a Worldwide Agentic Web* (perfil 0.2, borrador, puede cambiar): red de agentes en Neuro SAN HOCON/JSON, runtime JS en navegador, `agent-manifest.json`, peer-link y peer-policy, CORS, hosting HTTPS estático, BYOK opcional.
- Spec: https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md
- Entregables: URL pública, `.json` conforme, runtime, interfaz; descripción, capturas, **video < 2 min en YouTube con Francisco explicando con su voz (no IA)**.
- Criterios: implementación técnica (uso de la spec), diseño, impacto potencial (problema real; herramientas compartidas cuentan), calidad de la idea.
- Jurado: Babak Hodjat (Cognizant), Ramesh Raskar (MIT NANDA), Risto Miikkulainen (UT Austin).

## Idea acordada (18 nov 2026)
Bitácora de decisiones de agentes con **trazabilidad verificable, a prueba de alteraciones**, que vive 100 % en el navegador. Sin terceros (se descartaron Blerify, Vudy y Polygon por dependencia externa).
- Cada agente genera su identidad en el navegador (`did:key`, Ed25519 vía WebCrypto); la llave pública viaja en la bitácora exportada (no en el manifiesto, que es estático).
- Cada entrada: qué decidió, con qué permiso, qué dato usó (referencia/hash, no el dato privado), por qué, timestamp; firmada y enlazada al hash de la entrada anterior.
- El hash más reciente va en la bitácora exportada; el verificador guarda el último que vio por agente (detecta reescrituras completas).
- Lenguaje del pitch: "trazabilidad verificable" / "a prueba de alteraciones". **No decir "inmutable"** (en el navegador el dueño puede borrar su almacenamiento; lo que se garantiza es la detección). Sin lenguaje web3/cripto.

## Alcance (ajustado 18 nov 2026 tras `spec-fit.md`, aprobado por Francisco)
Restricciones que lo moldean: un sitio estático no puede reescribir su `agent-manifest.json`; el registrador solo corre en el origen de Rastro (un par carga solo la definición de datos de la red); firmas/identidad son trabajo futuro en la spec (§7), así que Rastro las aporta como extensión opcional sin romper conformidad.

- **Núcleo (P0):**
  1. **Sitio conforme**: `agent-manifest.json`, red Neuro SAN resuelta (JSON, sin includes) de **≥2 agentes**, `links.json`, CORS en artefactos públicos, HTTPS, runtime JS de la spec **sin parchear**, inferencia por defecto + BYOK opcional (la llave nunca entra a trazas ni a la bitácora).
  2. **Registrador automático**: se suscribe al canal de trazas del runtime (`TraceBus`) y registra cada decisión sin depender de que el modelo llame una herramienta. Cada entrada: qué, con qué permiso, referencia/hash del dato (no el dato), por qué, timestamp; JSON canónico, SHA-256, firmada con Ed25519 (`did:key` generado en el navegador), enlazada al hash anterior. Guardado en IndexedDB.
  3. **Exportar bitácora**: archivo JSON autocontenido (entradas + llave pública + hash cabeza), descargable.
  4. **Verificador**: pegar/subir una bitácora → verde/rojo y en qué entrada se rompe; guarda en su propio almacenamiento el último hash cabeza visto por cada `did:key` para detectar reescrituras completas.
  5. **Demo de alteración en vivo** + **carga de una red desde un segundo origen** (§6), mostrando que la red del par se registra en la bitácora de Rastro.
  6. ES/EN con toggle.
  7. **Testigos entre pares** (añadido 22 nov 2026): cuando el agente de Rastro interactúa con una red de otro origen, ambos lados intercambian un recibo firmado (Ed25519) con su `did:key`, su hash cabeza actual y el hash de la interacción; cada lado guarda el recibo del otro en su bitácora. El verificador usa esos recibos para detectar reescrituras completas sin servidor ni blockchain (refuerza, no reemplaza, el "último hash visto" local). Demo: reescribir la bitácora de A y mostrar que el recibo guardado en B lo delata.
  8. **Control de permisos** (añadido 22 nov 2026): antes de ejecutar una acción, el registrador/guardia consulta los permisos declarados (peer-policy y una política local de la red). Si no está permitida, se bloquea y se registra el intento negado (qué, quién, regla que lo negó, motivo). Mensaje: pasa de bitácora pasiva a control activo + recibo. Sin parchear `runtime/`: implementarlo como envoltura de site actions/herramientas o capa propia en el origen de Rastro.
- **P1 (si alcanza):** reporte que mapee la bitácora a requisitos de registro (EU AI Act art. 12, ISO/IEC 42001); empaquetar Rastro como módulo reutilizable para cualquier red; proponer `x-rastro` como issue al repo de la spec (herramientas compartidas cuentan en impacto); site action `website_*` para que el agente anote un "por qué" explícito además del registro automático; clave de extensión opcional en el manifiesto (p. ej. `x-rastro`) que declare "esta red publica bitácora verificable" y el formato, **sin** llave ni hash cabeza (no se pueden actualizar en estático); auditor de manifiestos/peer-policy; credencial de delegación firmada por el humano responsable.
- **Fuera:** publicar llave o hash cabeza dentro del manifiesto, backend propio, blockchain, servicios de terceros obligatorios, parchear `runtime/`.
- **Mensaje del pitch:** la spec deja identidad y firmas como trabajo futuro; Rastro es un componente reutilizable que agrega trazabilidad verificable y control de permisos a cualquier red, hoy, sin servidor, y los agentes se vuelven testigos unos de otros.
- **Riesgo de calendario:** el 30 nov 2026 se dejó un compromiso anterior y Rastro es ahora el foco principal, tras pulir Remesas. La ventana llega al 11 ene, con fiestas. Si el tiempo aprieta, priorizar 1–5 y 8; testigos (7) con demo mínima entre dos orígenes.

## Stack propuesto (a validar contra la spec)
- Sitio estático HTTPS; runtime JS de la spec en navegador; WebCrypto (Ed25519/SHA-256); IndexedDB para la bitácora; JSON canónico para hashear.
- UI ligera (SvelteKit estático o vanilla + Vite); landing con storytelling por scroll (referencia de Francisco: https://voidharvest.ldeleon.com/ — GSAP + ScrollTrigger) si alcanza.
- Inferencia: la del sitio por defecto + BYOK opcional; nunca exponer llaves.

## Preferencias de Francisco que aplican
- Hack/este bot prepara prompts para su agente de código y revisa resultados; no construye por su cuenta.
- Nunca inventar datos; etiquetar datos simulados; nunca exponer secretos.
- Marca neutral: sponsors solo como "powered by".
- Bilingüe ES/EN con toggle.
- Valor para su meta: caso de estudio público de gobernanza y seguridad de IA para su posicionamiento como CISO (documentarlo luego para focampo.com).

## Nombres
Nombre confirmado el **22 nov 2026** por Francisco: **Rastro** (ES: rastro / EN: trace). Ya no es nombre de trabajo. Alternativas descartadas: AgentLogs, Bitácora, TraceSeal, Huella.

## Pendientes al retomar
1. ~~Leer la spec 0.2~~ Hecho 18 nov → `spec-fit.md` (revisión 22 nov: spec 0.3, técnicamente igual). Revisar cambios del repo antes de codificar.
2. ~~Confirmar nombre~~ Hecho 22 nov: **Rastro**.
3. ~~Prompt 1 para el agente de código~~ Hecho 22 nov: `prompts/prompt-01-esqueleto.md` (P0 ítems 1–6). Ítems 7 y 8 quedan para el prompt 2.
