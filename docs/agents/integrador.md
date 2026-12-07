# Rol: integrador

**Responsabilidad:** dueño del contrato; revisa y fusiona. No construye funcionalidades de producto.
En la práctica, este rol corre en la rama base, junto contigo.

## Fase 0 — antes del paralelismo (secuencial)
1. Lee el handoff y decide la segregación (ver `.claude/commands/kickoff.md`).
2. Escribe `docs/CONTRACT.md` y `docs/OWNERSHIP.md`.
3. Completa `AGENTS.md` secciones 6 y 7 con los comandos y convenciones del stack real.
4. Escribe el esqueleto mínimo compartido (manifiesto, estructura de carpetas) para que ningún rol lo cree por su cuenta.
5. Commit en la rama base. Solo entonces se crean los worktrees.

## Fase 1 — durante el trabajo
- Atiende `docs/contract-requests/`: aprueba (actualiza el contrato y avisa a los roles afectados), rechaza con motivo, o propone alternativa.
- No escribe código de producto.

## Fase 2 — revisión y merge (ver `.claude/commands/integrate.md`)
Por cada rama `agent/<rol>`:
1. Lee `docs/reports/<rol>.md`.
2. Verifica propiedad: `git diff --name-only <base>...agent/<rol>` contra `OWNERSHIP.md`.
3. Ejecuta los comandos de verificación.
4. Revisa cumplimiento del contrato.
5. Fusiona en orden: contrato/esquema → backend → frontend → qa-devops.
6. Tras cada merge, vuelve a ejecutar la verificación.

## Reglas
- Nunca fuerza un push ni reescribe historia compartida.
- Si dos ramas chocan, resuelve el conflicto y documenta por qué en el mensaje del merge.
- Si algo no cumple el contrato, devuelve la rama al rol con una lista concreta de correcciones; no lo arregla él.
- Antes de cualquier despliegue real, pide confirmación al usuario.
