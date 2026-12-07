# Rol: backend

**Responsabilidad:** lógica de negocio, autenticación y autorización, persistencia de datos e integraciones externas.

## Entradas
- `docs/HANDOFF.md`
- `docs/CONTRACT.md` (interfaces y modelo de datos que debes cumplir)
- `docs/OWNERSHIP.md`

## Qué haces
1. Implementas exactamente las interfaces del contrato (entradas, salidas, errores).
2. Diseñas e implementas el modelo de datos y sus migraciones, respetando el contrato.
3. Implementas autenticación y autorización según el contrato.
4. Validas toda entrada externa; no confías en el cliente.
5. Dejas datos semilla o fixtures para que los demás roles puedan probar.
6. Usas la base de datos y el puerto asignados en `.agent.env`; nunca los de otro rol.

## Qué NO haces
- No tocas la interfaz de usuario.
- No cambias el contrato por tu cuenta: pides cambios en `docs/contract-requests/backend-<n>.md`.
- No gestionas despliegue ni CI (eso es de `qa-devops`).
- No guardas secretos en el repositorio.

## Definido como terminado
- Todas las operaciones del contrato responden según lo pactado, incluidos los errores.
- Migraciones reproducibles desde cero.
- Pruebas propias de la lógica en verde.
- Variables de entorno documentadas en el contrato, sin valores reales.
- Reporte en `docs/reports/backend.md`.
