# Agent Kit — varios agentes en un mismo proyecto, sin que se pisen

Kit agnóstico al stack. Los roles se definen por responsabilidad; el análisis de si conviene dividir sale de tu documento de alcance.

## Instalación (una vez por proyecto)

Copia el contenido de esta carpeta a la raíz del proyecto:

```
AGENTS.md
CLAUDE.md                      # solo importa AGENTS.md
docs/                          # plantillas y archivos de rol
.claude/commands/              # /kickoff y /integrate
scripts/agents.sh
```

Si tu proyecto ya tiene `CLAUDE.md` o `AGENTS.md`, fusiona a mano en vez de sobrescribir. Si usas Cursor u otro agente, `AGENTS.md` es la fuente común.

## Flujo

1. **Alcance.** Escribe `docs/HANDOFF.md` (puedes usar `docs/HANDOFF.template.md` o pegar tu propio documento).
2. **Kickoff.** En una sesión de Claude Code en la raíz: `/kickoff` (o `/kickoff ruta/al/handoff.md`).
   - Lee el alcance y escribe `docs/ANALISIS_SEGREGACION.md` con un veredicto: `DIVIDIR`, `PARCIAL` o `UN SOLO AGENTE`.
   - **Se detiene y espera tu aprobación.**
   - Con tu visto bueno: contrato, propiedad de archivos, comandos del stack, commit y worktrees.
3. **Trabajo en paralelo.** Una terminal por rol, cada una en su worktree:
   ```
   cd ../<proyecto>-worktrees/frontend && claude
   ```
   Primer prompt: *"Eres el rol frontend. Lee AGENTS.md, docs/agents/frontend.md, docs/CONTRACT.md y docs/OWNERSHIP.md, y empieza."*
4. **Integración.** En la rama base: `/integrate`. Revisa propiedad, contrato y verificación, y te propone el orden de merge. Tú apruebas cada merge.

## Script de worktrees

```
scripts/agents.sh up frontend backend qa-devops   # crea rama agent/<rol> y worktree por rol
scripts/agents.sh list
scripts/agents.sh down [--force] [rol...]         # no borra las ramas
```

Cada worktree recibe `.agent.env` (no versionado) con `AGENT_PORT`, `AGENT_DB_SUFFIX` y `AGENT_CACHE_DB`, para que los agentes no compartan puertos ni bases de datos. Úsalo solo si tu stack lo necesita.

Dos ganchos opcionales, que el kickoff crea según el stack:
- `.agent-copy`: archivos locales no versionados a copiar a cada worktree (por ejemplo `.env`), uno por línea.
- `scripts/worktree-post-setup.sh`: se ejecuta dentro de cada worktree nuevo (instalar dependencias, etc.).

Requisitos: `git` y `bash`. La rama base debe tener al menos un commit.

## Cuándo NO usarlo

Proyectos de menos de un día, muy acoplados, o exploratorios. El kickoff puede concluir `UN SOLO AGENTE`, y es una respuesta válida.

## Principios

- **Fase 0 secuencial:** el contrato y la propiedad de archivos se escriben antes del paralelismo.
- **El contrato lo cambia solo el integrador**, a partir de solicitudes en `docs/contract-requests/`.
- **Cada archivo compartido tiene un solo dueño.**
- **Tu cuello de botella es la revisión.** Empieza con 2 agentes y sube a 3 cuando el flujo de merge sea cómodo.
