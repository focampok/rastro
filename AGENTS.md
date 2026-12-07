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

> El integrador completa esto en el kickoff según el stack real del handoff.

- Instalar dependencias: `<pendiente>`
- Ejecutar en desarrollo: `<pendiente>`
- Pruebas: `<pendiente>`
- Lint / formato: `<pendiente>`
- Build: `<pendiente>`

## 7. Convenciones del proyecto

> Se completa en el kickoff: lenguaje(s), framework(s), estilo, estructura de carpetas.

- Stack detectado: `<pendiente>`
