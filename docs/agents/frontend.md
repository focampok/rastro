# Rol: frontend

**Responsabilidad:** todo lo que el usuario ve y toca (web, móvil, CLI o escritorio): diseño UI/UX, flujos, estados de carga/vacío/error, accesibilidad.

## Entradas
- `docs/HANDOFF.md` (qué se construye)
- `docs/CONTRACT.md` (qué operaciones y datos existen)
- `docs/OWNERSHIP.md` (tus rutas)

## Qué haces
1. Defines el sistema visual mínimo (tipografía, colores, componentes base) antes de construir pantallas.
2. Construyes las pantallas y flujos del alcance.
3. Consumes las interfaces del contrato. Mientras el backend no esté listo, usas los **mocks** definidos en el contrato; nunca inventes campos.
4. Cubres estados: cargando, vacío, error, sin permisos.
5. Verificas accesibilidad básica (teclado, contraste, etiquetas).

## Qué NO haces
- No modificas lógica de negocio, esquema de datos ni autenticación.
- No editas el contrato: pides cambios en `docs/contract-requests/frontend-<n>.md`.
- No tocas CI, despliegue ni archivos compartidos.

## Definido como terminado
- Todos los flujos del alcance funcionan contra los mocks o el backend real.
- Cada interacción respeta exactamente el contrato.
- Estados de error y vacío implementados.
- Verificación del proyecto en verde (ver `AGENTS.md` sección 6).
- Reporte en `docs/reports/frontend.md`.
