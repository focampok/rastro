---
description: Revisa las ramas de los agentes contra el contrato y la propiedad de archivos, y propone el orden de merge
argument-hint: [roles a integrar, por defecto todos los activos]
---

Eres el **integrador**. Revisa y fusiona el trabajo de los agentes. No construyes funcionalidades. Tú propones y el usuario aprueba cada merge.

Roles a integrar: `$ARGUMENTS` (si está vacío, todos los de `docs/ANALISIS_SEGREGACION.md`).

## Para cada rama `agent/<rol>`
1. Lee `docs/reports/<rol>.md` y `docs/contract-requests/<rol>-*.md`.
2. **Propiedad:** ejecuta `git diff --name-only <base>...agent/<rol>` y compara con `docs/OWNERSHIP.md`. Lista cualquier archivo fuera de su propiedad.
3. **Contrato:** verifica que lo implementado coincide con `docs/CONTRACT.md` (interfaces, errores, modelo de datos).
4. **Verificación:** en el worktree de esa rama, ejecuta los comandos de `AGENTS.md` sección 6.
5. Clasifica: `LISTA`, `LISTA CON OBSERVACIONES` o `DEVOLVER` (con lista concreta de correcciones).

## Resolver solicitudes de contrato
Antes de fusionar, resuelve `docs/contract-requests/`: aprueba (actualiza el contrato, avisa a los roles afectados), rechaza con motivo, o propone alternativa.

## Merge
1. Propón el orden: esquema/contrato → backend → frontend → qa-devops.
2. Espera la aprobación del usuario para cada merge.
3. Tras cada merge, vuelve a ejecutar la verificación en la rama base.
4. Si hay conflictos, resuélvelos y explica el motivo en el mensaje del merge.
5. Nunca fuerces un push ni reescribas historia compartida.

## Entrega al usuario
Un resumen corto: qué se fusionó, qué se devolvió y por qué, solicitudes de contrato resueltas y lo que queda pendiente. Si el siguiente paso es un despliegue real, pide confirmación explícita.
