# Propuesta previa a publicar

Solo propuesta. No se borró, no se movió y no se reescribió nada. El remoto sigue privado.

El criterio: lo que un revisor del reto necesita para correr la demo y entender el formato se queda. Lo que solo sirve para coordinar agentes se saca del árbol público, a un repo o rama privada, el día que Francisco decida publicar.

| Ruta | Propuesta | Por qué |
|---|---|---|
| `README.md` | Conservar | Entrada bilingüe de la demo, límites de los recibos y comandos. |
| `LICENSE` | Conservar | Apache-2.0. El runtime vendorizado conserva su `LICENSE.txt`. |
| `docs/CONTRACT.md` | Decidir al final: conservar depurado como nota interna, o sustituirlo en el árbol público por `docs/FORMAT.md` y `docs/INTEGRATION.md` | Contiene el formato del producto y coordinación entre agentes. No conservarlo tal cual en el árbol público. |
| `docs/FORMAT.md` | Conservar | Especificación pública de bitácora, recibos, IndexedDB, guardia y verificación. |
| `docs/INTEGRATION.md` | Conservar | Guía pública de integración del módulo sin parchear el runtime. |
| `docs/reports/integrador-hito2.md` | Conservar hasta cerrar la revisión; después mover fuera | Es el informe de este hito. No hace falta en el árbol público. |
| `docs/reports/integrador.md` | Mover fuera | Informe interno del hito 1. El README ya cubre el estado actual. |
| `docs/reports/pre-publicacion.md` | Mover fuera antes de publicar | Este archivo habla del propio aseo y del correo del historial. |
| `docs/CONTRACT.template.md` | Mover fuera | Plantilla del kit de agentes, no del producto. |
| `docs/OWNERSHIP.md` | Mover fuera | Reparte archivos entre roles. No lo necesita quien clona la demo. |
| `docs/OWNERSHIP.template.md` | Mover fuera | Plantilla del kit. |
| `docs/ANALISIS_SEGREGACION.md` | Mover fuera | Decisión interna de trabajar en un solo agente. |
| `docs/agents/` | Mover fuera | Roles del kit. |
| `docs/HANDOFF.template.md` | Mover fuera | Plantilla de relevo entre agentes. |
| `docs/reviews/` | Mover fuera | Revisión interna del hito 1. Útil para el autor, no para el público. |
| `AGENTS.md` | Mover fuera | Reglas de trabajo de los agentes. |
| `CLAUDE.md` | Mover fuera | Solo importa `AGENTS.md`. |
| `.claude/` | Mover fuera | Comandos del kit. |
| `HANDOFF.md` | Mover fuera | Nota de relevo, no de producto. |
| `spec-fit.md` | Mover fuera | Notas de encaje con la spec. El README ya cita perfil y `HEAD`. |
| `extract.md` | Mover fuera | Notas de trabajo. |
| `prompts/` | Mover fuera | Órdenes de construcción de los hitos. |
| `scripts/agents.sh` | Mover fuera | Crea worktrees de roles. Esta fase no los usa. |
| `.impeccable/` | Mantener ignorado; confirmado con `git status --ignored` (`hook.cache.json` está excluido por `.git/info/exclude`) | Configuración local de trabajo de diseño. |
| `partner/public/rastro-core/` | Mantener ignorado y generarlo durante el build | Copia generada desde `public/rastro-core/`. |
| `docs/CONTRACT.md` | Punto a decidir (ver fila anterior) | El árbol público debe preferir los documentos de formato e integración depurados. |

No eliminar ninguno mientras el repo privado siga siendo el lugar de trabajo. «Mover fuera» significa otro repo privado o una rama que no se publique, después de la revisión. El día de la publicación se comprueba que el clone público sigue pasando `npm test`, `npm run build`, `npm run build:partner` y `npm run e2e`.

## Correo personal en el historial

Los commits de `main`, incluidos los hitos 2 y 3, llevan el correo personal `Francisco Ocampo <fjocampok@gmail.com>`. Francisco decidió el 7 dic 2026 que el correo personal en el historial está bien. No se reescribe nada ni se crea un repo nuevo por este motivo.

El remoto ya tiene al menos hasta `dd4f4bf` (`main...origin/main`). Aunque el repo sea privado, GitHub guarda ese correo en los commits que ya recibió.

### Opción 1 — Dejar el historial y cambiar solo lo futuro

Usar el noreply de GitHub (`ID+usuario@users.noreply.github.com`) en los commits nuevos. El correo personal sigue en los commits ya empujados y en los de este hito.

Riesgo bajo. No reescribe nada. Quien haga público el repo publica también el correo viejo.

### Opción 2 — Reescribir el historial y volver a empujar

`git filter-repo` (o equivalente) sustituye el autor y el committer, y después hace falta un force push a `main`.

Riesgos: cambia todos los SHA; el `origin/main` actual deja de coincidir; un force push pisa la rama; cualquier clon local queda inválido; issues, PRs o caches de GitHub pueden conservar el correo aunque el repo nunca haya sido público. No se hace salvo un pedido explícito de Francisco.

### Opción 3 — Repo nuevo con un solo árbol limpio

Crear otro repo privado, con un commit inicial del árbol ya aseado y con el noreply como autor. El repo viejo se queda privado o se borra cuando el nuevo esté verificado.

Riesgos: se pierde el historial de los hitos; hay que borrar o mantener privado el repo viejo, porque el correo sigue ahí; los enlaces y el remoto actual cambian. Es más simple que reescribir si el objetivo es un público sin ese correo y sin las notas de agentes.

Recomendación: no tocar el historial. El aseo pre-publicación se hace al final, después del P1, en una copia o rama aparte y solo con OK explícito de Francisco. El repo actual no se hace público sin esa aprobación.
