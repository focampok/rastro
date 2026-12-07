# OWNERSHIP — Quién posee qué

> Lo escribe el **integrador** en el kickoff. Cada ruta tiene un solo dueño.
> Si dos roles necesitan la misma ruta, el integrador la reasigna o la divide.

## Rutas por rol

| Rol | Rutas que posee | Rutas que NO debe tocar |
|---|---|---|
| frontend | `<pendiente>` | `<pendiente>` |
| backend | `<pendiente>` | `<pendiente>` |
| qa-devops | `<pendiente>` | `<pendiente>` |
| integrador | `docs/CONTRACT.md`, `docs/OWNERSHIP.md`, `AGENTS.md`, `docs/agents/`, raíz del repo | código de producto |

## Archivos compartidos (un solo dueño)

| Archivo | Dueño | Cómo pedir cambios los demás |
|---|---|---|
| Manifiesto de dependencias | `<pendiente>` | Nota en reporte o `contract-requests/` |
| Esquema de base de datos / migraciones | `<pendiente>` | idem |
| Configuración global y lockfiles | `<pendiente>` | idem |
| CI / Dockerfiles | `qa-devops` | idem |

## Verificación automática

El integrador comprueba antes de cada merge que una rama solo modificó rutas de su dueño:

```
git diff --name-only <base>...agent/<rol>
```
