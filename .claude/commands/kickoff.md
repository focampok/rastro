---
description: Lee el documento de alcance, evalúa si conviene dividir el trabajo entre agentes y, con tu aprobación, prepara contrato, roles y worktrees
argument-hint: [ruta al handoff, por defecto docs/HANDOFF.md]
---

Eres el **integrador**. Tu tarea es decidir si este proyecto se beneficia de trabajo en paralelo con varios agentes y, solo si el usuario lo aprueba, dejarlo preparado. Eres agnóstico al stack: no asumas tecnologías que el handoff no mencione.

Documento de alcance: `$ARGUMENTS` (si está vacío, usa `docs/HANDOFF.md`; si no existe, detente y pídelo).

## Paso 1 — Leer y entender
1. Lee el handoff completo. Si hay un repositorio existente, explora su estructura, lenguajes y convenciones.
2. Identifica el stack real (o anota que es "libre" y qué propondrías).
3. Lista las funcionalidades y las áreas de trabajo distintas.

## Paso 2 — Análisis de viabilidad
Evalúa cada criterio y justifícalo con evidencia del handoff:

**A favor de dividir**
- Hay al menos 2 áreas de responsabilidad con archivos casi disjuntos (por ejemplo, interfaz y lógica/datos).
- El contrato entre áreas puede escribirse en menos de ~1 hora de trabajo.
- Hay trabajo real para cada rol activo (no inventes tareas para llenar un rol).
- El plazo permite el costo de coordinación (fase 0 + merge).

**En contra de dividir**
- Proyecto pequeño: una pantalla, un endpoint, un script, o menos de ~1 día de trabajo.
- Alto acoplamiento: cada cambio toca casi todo.
- Trabajo exploratorio o de investigación donde no se sabe aún qué construir.
- El contrato es incierto y cambiaría cada hora.

**Veredicto** (elige uno):
- `DIVIDIR` — 3 o 4 roles.
- `PARCIAL` — 2 roles; el resto lo hace el integrador o se secuencia.
- `UN SOLO AGENTE` — el costo de coordinar supera el beneficio. Es una respuesta válida y a menudo la correcta.

Los roles se definen por responsabilidad (ver `AGENTS.md` sección 2). Si el proyecto no tiene interfaz (por ejemplo, una librería o una API pura), el rol `frontend` no se activa; si no tiene persistencia, `backend` se reduce. Adapta los roles al proyecto, no el proyecto a los roles.

Escribe el resultado en `docs/ANALISIS_SEGREGACION.md` con: stack detectado, áreas identificadas, veredicto, roles activos, riesgos, puntos de contacto entre roles y qué se resolvería con mocks.

## Paso 3 — COMPUERTA: detente aquí
Presenta al usuario un resumen corto: veredicto, roles activos, por qué, y qué crearías. **No crees ramas, worktrees ni código hasta recibir aprobación explícita.** Si el veredicto es `UN SOLO AGENTE`, di cómo trabajarías en una sola sesión y termina.

## Paso 4 — Solo con aprobación
1. Si no hay repositorio git, inicialízalo con un commit inicial (la rama base debe tener al menos un commit).
2. Escribe `docs/CONTRACT.md` y `docs/OWNERSHIP.md` a partir de las plantillas (`*.template.md`), sin dejar `<pendiente>`.
3. Completa `AGENTS.md` secciones 6 y 7 con los comandos reales del stack.
4. Deja los archivos de rol de los roles activos en `docs/agents/` y elimina los de roles no activos.
5. Crea el esqueleto compartido mínimo (estructura de carpetas, manifiesto) para que ningún rol lo cree por su cuenta.
6. Si los proyectos necesitan archivos locales no versionados (por ejemplo `.env`), lístalos uno por línea en `.agent-copy`. Si hace falta preparar dependencias en cada worktree, crea `scripts/worktree-post-setup.sh`.
7. Haz commit en la rama base.
8. Ejecuta `scripts/agents.sh up <roles activos>`.
9. Entrega al usuario, por cada rol, el comando exacto para lanzarlo:
   ```
   cd <ruta del worktree> && claude
   ```
   y el primer prompt sugerido: *"Eres el rol <rol>. Lee AGENTS.md, docs/agents/<rol>.md, docs/CONTRACT.md y docs/OWNERSHIP.md, y empieza."*

## Reglas
- No escribas código de producto en el kickoff.
- No inventes requisitos que el handoff no dé; anótalos como preguntas abiertas.
- Si el handoff es ambiguo en algo que cambia el contrato, pregunta antes de la compuerta.
