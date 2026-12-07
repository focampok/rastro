# AGENTS.md — Reglas comunes para todos los agentes

> Fuente única de reglas. `CLAUDE.md` solo importa este archivo.
> Este kit es agnóstico al stack: los roles se definen por **responsabilidad**, no por tecnología.

## 1. Antes de escribir una línea

1. Lee este archivo completo.
2. Lee tu archivo de rol: `docs/agents/<tu-rol>.md`.
3. Lee `docs/CONTRACT.md` y `docs/OWNERSHIP.md`.
4. Lee `.agent.env` en la raíz de tu worktree (rol, puerto y sufijo de base de datos asignados).

Si falta alguno de estos archivos, detente y avisa. No improvises el contrato.

## 2. Roles

| Rol | Responsabilidad (independiente del stack) |
|---|---|
| `frontend` | Todo lo que el usuario ve y toca: interfaz, UX, estados de carga/error, accesibilidad. Puede ser web, móvil, CLI o escritorio. |
| `backend` | Lógica de negocio, autenticación/autorización, persistencia de datos, integraciones externas. |
| `qa-devops` | Pruebas contra el contrato, empaquetado, CI, despliegue y configuración de entornos. |
| `integrador` | Dueño del contrato, revisa y fusiona. No construye funcionalidades. |

No todos los proyectos usan los 4 roles. `docs/ANALISIS_SEGREGACION.md` indica cuáles están activos.

## 3. Reglas de oro

1. **Solo edita lo que tu rol posee** según `docs/OWNERSHIP.md`. Si necesitas cambiar algo ajeno, no lo edites.
2. **El contrato no se edita desde un worktree de rol.** Si necesitas un cambio, crea `docs/contract-requests/<rol>-<n>.md` explicando qué y por qué, y sigue trabajando con una suposición documentada. El integrador decide.
3. **Archivos compartidos** (manifiestos de dependencias, esquemas de base de datos, configuración global, lockfiles) los toca solo su dueño asignado en `OWNERSHIP.md`.
4. **Usa tus recursos asignados** (`.agent.env`): puerto, base de datos y caché separados. Nunca uses los de otro rol.
5. **No hagas push a la rama base ni merges.** Trabaja solo en tu rama `agent/<rol>`.
6. **Commits pequeños y frecuentes**, con prefijo del rol: `frontend: agrega formulario de login`.
7. **No inventes trabajo fuera del alcance.** Si ves algo útil pero fuera de tu área, anótalo en tu reporte.
8. **Mantén la suite verde.** No dejes tests rotos ni desactivados para "pasar".

## 4. Definición de "terminado" (común)

- Cumple lo definido en tu archivo de rol.
- Corren sin errores los comandos de verificación de la sección 6.
- No tocaste archivos fuera de tu propiedad.
- Escribiste tu reporte en `docs/reports/<rol>.md` (formato en la sección 5).

## 5. Reporte al integrador

Al terminar (o al bloquearte), escribe `docs/reports/<rol>.md`:

```
# Reporte <rol>
## Hecho
## Pendiente / bloqueado
## Suposiciones que hice sobre el contrato
## Solicitudes de cambio al contrato (enlaces a docs/contract-requests/)
## Cómo verificar (comandos exactos)
## Archivos fuera de mi propiedad que tuve que tocar (idealmente ninguno)
```

## 6. Comandos del proyecto

- Instalar dependencias: `npm install`
- Ejecutar en desarrollo (dos terminales): `npm run dev` (origen Rastro, `http://localhost:5173`) y `npm run dev:partner` (origen par, `http://localhost:5174`)
- Pruebas: `npm test` (suite de Vitest; 33 pruebas al cierre del hito 1)
- Lint / formato: no configurado todavía; no se añadió ESLint/Prettier en el hito 1
- Build: `npm run build` (sitio principal en `dist/`) y `npm run build:partner` (par en `dist-partner/`)
- Preview del build: `npm run preview` y `npm run preview:partner`

## 7. Convenciones del proyecto

- Stack detectado: JavaScript vanilla (ESM) + Vite 8; WebCrypto (Ed25519/SHA-256); IndexedDB; Vitest 5. Sin backend propio.
- Estructura: `src/rastro/` (núcleo de trazabilidad), `src/ui/` (interfaz e i18n), `public/` (artefactos estáticos, manifiesto, red, acciones y runtime vendorizado), `partner/` (segundo origen), `tests/`.
- Runtime: `public/runtime/` y `partner/public/runtime/` son copias **byte-idénticas** del runtime oficial; no se editan. Si cambia la spec, se reemplazan desde el repo oficial y se anota la versión.
- Cripto: JSON canónico RFC 8785, SHA-256 y Ed25519 solo con WebCrypto. No se añaden librerías de cripto.
- Contrato de datos: `docs/CONTRACT.md` (entrada `rastro-log-v1`, export, IndexedDB, hooks).
- Idioma: UI bilingüe ES/EN; entradas de bitácora en inglés técnico; documentación del proyecto en español.
- Datos: todo dato de demostración se etiqueta «simulado»/«simulated». Nunca se registran secretos, llaves privadas ni claves BYOK.
- Lenguaje del pitch: «trazabilidad verificable» / «a prueba de alteraciones» / «tamper-evident». Nunca «inmutable».
- Commits: prefijo del rol (`integrador:`, `backend:`, `frontend:`, `qa-devops:`). La rama base es `main`; el remoto es privado hasta que Francisco decida publicarlo.
