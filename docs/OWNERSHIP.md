# OWNERSHIP — Quién posee qué

> Dueño: **integrador**. Se decidió un solo agente para esta fase
> (`docs/ANALISIS_SEGREGACION.md`), así que no hay worktrees ni ramas `agent/<rol>`.
> Esta tabla existe para el siguiente hito: si el P1 se divide, el integrador la ajusta
> antes de crear worktrees.

## Rutas por rol

| Rol | Rutas que posee | Rutas que NO debe tocar |
|---|---|---|
| Sesión única (hitos 1 y 2) | `public/rastro-core/`, `src/ui/`, `public/` (excepto `public/runtime/`), `partner/` (excepto `partner/public/runtime/` y la copia generada `partner/public/rastro-core/`), `tests/`, `scripts/e2e/`, `index.html`, `verifier.html`, `package.json`, `package-lock.json`, `vite.config.js`, `partner/vite.config.js` | `public/runtime/`, `partner/public/runtime/` |
| integrador | `docs/CONTRACT.md`, `docs/OWNERSHIP.md`, `docs/ANALISIS_SEGREGACION.md`, `docs/reports/`, `AGENTS.md`, `README.md`, `LICENSE` | código de producto |
| frontend (P1, si se activa) | `src/ui/`, `index.html`, `verifier.html`, estilos | núcleo `src/rastro/`, runtime |
| backend (P1, si se activa) | `src/rastro/` (canonical, id, chain, store, logger, export, verify) | UI, runtime, manifiestos sin pacto |
| qa-devops (P1, si se activa) | `tests/`, CI, `_headers`, guiones de despliegue | código de producto, contrato |

## Archivos compartidos (un solo dueño)

| Archivo | Dueño | Cómo pedir cambios los demás |
|---|---|---|
| `package.json` / `package-lock.json` | integrador (hito 1) | Nota en `docs/contract-requests/` |
| `public/agent-manifest.json`, `public/rastro.network.json`, `public/links.json` | integrador (hito 1) | idem |
| `partner/public/*` (manifiesto y red del par) | integrador (hito 1) | idem |
| `public/runtime/` y `partner/public/runtime/` | **nadie**: copia vendorizada intacta | No se edita; se reemplaza solo desde el repo oficial |
| `public/bridge/action-bridge.html` | **nadie**: plantilla oficial | No se edita |
| CI / Dockerfiles | qa-devops (cuando exista) | idem |

## Verificación automática

Antes de cada merge, el integrador comprueba que una rama solo modificó rutas de su
dueño:

```bash
git diff --name-only main...agent/<rol>
```

Hoy no hay ramas de rol. La verificación del hito 1 es `npm test` y `npm run build`.
