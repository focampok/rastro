# Reporte integrador — hito 1 (prompt 1, P0 1–6)

Fecha: **7 dic 2026**. Rol: integrador. Rama: `main`. Repositorio:
`https://github.com/focampok/rastro` (**privado**).

## Hecho

- Repositorio local inicializado y remoto privado creado en GitHub (instrucción explícita
  de Francisco). Commit inicial del kit y el alcance: `a26d7a9`.
- Se releyó la spec y el runtime oficiales:
  - Spec: **MVP Profile 0.3** (18 nov 2026). Sin cambios técnicos respecto a 0.2.
  - Repo `cognizant-ai-labs/agentic-web`: `HEAD` **`e648b7e`** (el prompt esperaba
    `e342997`). El archivo de la spec no cambió; el runtime sí (836 inserciones en 16
    archivos: conexión Otari, Trusted Types, UI, modelo, etc.). El sitio se adaptó a
    `HEAD` y el runtime se copió **byte-idéntico**.
- **Sitio conforme:** `public/agent-manifest.json`, `public/rastro.network.json`
  (2 agentes, JSON resuelto, sin includes), `public/links.json`, CORS en dev y `_headers`,
  runtime vendorizado intacto con `LICENSE.txt`.
- **Registrador automático** suscrito al `TraceBus` después de `boot()`. Una identidad
  `did:key` y una cadena por agente; entradas con JSON canónico RFC 8785, SHA-256,
  Ed25519, `prev`, `hash` y `signature`; IndexedDB.
- **Exportación** `rastro-log-v1` autocontenida (entradas + llaves públicas + head). Sin
  llaves privadas ni BYOK.
- **Verificador** (`verifier.html`): valida canónico, cadena, firmas y head; guarda el
  último head visto por `did:key`; detecta reescrituras completas; verde/rojo y primera
  entrada rota.
- **Demo de alteración** y **restauración** en la UI.
- **Segundo origen** en `:5174` con su propio manifiesto, red de 2 agentes y runtime
  intacto. Rastro carga su red y registra `remote_fetch`, `remote_call` y los agentes del
  par en su bitácora.
- **ES/EN** con toggle y persistencia. Estados vacío/error/carga y `aria-live`.
- **Extensión `x-rastro`** en el manifiesto, sin llave ni head.
- **Hooks del prompt 2** (`wrapExecute`, `onPeerInteraction`) presentes y conectados, sin
  implementar los ítems 7 y 8.
- **Documentación:** README bilingüe, `docs/CONTRACT.md`, `docs/OWNERSHIP.md`,
  `AGENTS.md` secciones 6 y 7.
- **Pruebas:** 33 pruebas en Vitest, todas en verde. Build de ambos orígenes.
- **Verificación en navegador** con Chrome headless (CDP) contra dev y contra el build de
  producción:
  - Turno del agente con mock: 42 entradas, 2 agentes.
  - Carga del par: `remote_fetch` start/end con `peerOrigin=localhost:5174` y ejecución de
    los agentes del par.
  - Export válido → verificador verde; export alterado → rojo con la entrada 0 del agente
    correcto; restauración → verde.
  - Reescritura completa firmada con la llave real del navegador → «Rewrite detected»;
    después, el export original sigue verde.
  - Botones de exportar/alterar/restaurar del build de producción: tres archivos
    descargados; el segundo falla con «entry hash does not match its content».
  - Toggle ES/EN comprobado.
  - Sin excepciones ni errores de consola.

## Pendiente / bloqueado

- **Prompt 2 (ítems 7 y 8):** recibos firmados entre pares y guardia de permisos que
  bloquea acciones. Los hooks existen; falta implementarlos y ampliar el contrato.
- **P1:** reporte regulatorio (EU AI Act art. 12, ISO/IEC 42001), empaquetado como módulo
  reutilizable, issue `x-rastro` al repo de la spec, acción `website_*` para anotar un
  «por qué», auditor de manifiestos/peer-policy, credencial de delegación.
- **Landing** con storytelling por scroll (GSAP/ScrollTrigger), si el tiempo alcanza.
- **Despliegue HTTPS** y CORS del host real; el par de producción sigue siendo una URL
  fácil de cambiar (`PARTNER_URL`).
- **Decisión de Francisco:** hacer público el repositorio (hoy privado) y grabar el video
  < 2 min con su voz.
- **Antes de prompt 2:** releer `HEAD` de la spec y del runtime otra vez.
- Bloqueos: ninguno.

## Suposiciones que hice sobre el contrato

- La red del par vive en `http://localhost:5174/partner_archive`; su nombre debe coincidir
  con el último segmento de la URL (spec §3.2).
- Las acciones del sitio son `local-only`; el bridge no comparte acciones. Por eso
  `public/bridge/bridge-actions.js` es un no-op válido y el manifiesto del bridge solo
  declara la red.
- Los eventos cuyo actor es un agente del par se registran en la cadena del front man de
  Rastro (`rastro_desk`): la bitácora registra lo que Rastro observó, no impersona al par.
- `what` y `permission` se guardan en inglés técnico; la UI traduce las etiquetas fijas.
- `dataRef` es `sha256:` del evento redactado. No se guardan prompts, resultados crudos ni
  datos privados.
- Si la traza no aporta motivo, `why` es literalmente `not provided by trace`.
- La inferencia por defecto es `browser://mock`; BYOK queda en el panel del runtime.
- La detección de reescritura requiere que el verificador haya visto antes ese `did:key`.

## Solicitudes de cambio al contrato (enlaces a `docs/contract-requests/`)

Ninguna en este hito. Para el prompt 2 propongo:

1. Añadir al contrato el recibo firmado entre pares (campos, formato, cuándo se guarda y
   cómo lo usa el verificador) antes de implementar el ítem 7.
2. Definir la política local de permisos y el formato de la entrada de intento denegado
   antes del ítem 8.
3. Decidir si el recibo y el intento denegado usan el mismo `rastro-log-v1` o un tipo de
   entrada nuevo.

## Cómo verificar (comandos exactos)

```bash
npm install
npm test                 # 33 pruebas
npm run build            # dist/
npm run build:partner    # dist-partner/

# Dos terminales:
npm run dev              # http://localhost:5173
npm run dev:partner      # http://localhost:5174
```

Pasos manuales:

1. Abrir `http://localhost:5173/` y escribir en el chat. La bitácora debe crecer con
   entradas firmadas de `rastro_desk` y `rastro_clerk`.
2. Pulsar **Cargar red del par**. Debe aparecer una entrada `remote fetch` con
   `peer=localhost:5174` y ejecutarse los agentes del par.
3. Pulsar **Exportar bitácora**. En `/verifier.html`, subir el archivo: verde.
4. Pulsar **Alterar una entrada (simulación)**, exportar y verificar: rojo, entrada 0.
5. Pulsar **Restaurar entrada**, exportar y verificar: verde de nuevo.
6. Verificar una segunda vez un export válido; luego probar una reescritura completa (se
   probó con una cadena nueva firmada con la llave del navegador): rojo con «Rewrite
   detected».
7. Probar el toggle ES/EN.

Build de producción:

```bash
npm run preview          # :5173
npm run preview:partner  # :5174
```

Los mismos pasos deben funcionar; se comprobaron con Chrome headless.

## Archivos fuera de mi propiedad que tuve que tocar

Ninguno: en esta fase hay un solo agente y `docs/OWNERSHIP.md` lo refleja. Las copias del
runtime son vendorizadas y no se editaron (`diff -r` idéntico entre los dos orígenes).

## Desviaciones y notas para revisión

- **Carga del runtime por URL.** Vite 8 rechaza importar un archivo JS dentro de `public/`.
  `src/ui/main.js` y `partner/main.js` construyen la URL en tiempo de ejecución y usan
  `import(/* @vite-ignore */ url)`. Así el runtime sigue sin empaquetarse ni modificarse.
- **Hooks duplicados.** El runtime carga `public/site-actions.js` por URL, así que ese
  módulo no puede importar `src/rastro/hooks.js`. La copia que carga es
  `public/rastro-hooks.js`; `src/rastro/hooks.js` es el espejo para el código empaquetado.
  Deben mantenerse sincronizadas.
- **Bridge no-op.** La plantilla oficial de `bridge-actions.js` importa código de negocio
  que Rastro no tiene. Como no se comparten acciones, se dejó un módulo válido que no
  registra nada; `action-bridge.html` sí es la plantilla oficial.
- **Bridge del par.** El build oficial genera `bridge/agent-manifest.json` y
  `bridge/action-bridge.html`; aquí se escribieron a mano porque no se usa
  `build_network.mjs` (la red ya se publica resuelta en JSON).
- **UI del runtime en inglés.** El shell de Rastro es bilingüe; el runtime vendorizado no
  se parchea.
- **Spec/runtime cambiaron** desde el prompt (`e342997` → `e648b7e`). Se adaptó y se
  verificó que el archivo de la spec sigue en 0.3.
- **Repositorio remoto.** El prompt 1 decía no crear remoto; Francisco lo autorizó
  explícitamente y se creó **privado**. No se desplegó nada.
- **`.well-known`** de descubrimiento: omitido (opcional en la spec §3.3).
