# Reporte integrador — hito 3

Fecha: 23 dic 2026. Trabajo local en `main`; sin push, publicación, despliegue, issue upstream, limpieza ni reescritura de historial.

## Parte 0 — I1–I4 y menores

- **I1:** `RASTRO_ORIGIN` y `PARTNER_ORIGIN` son la fuente de orígenes de build, con defaults locales. Marcadores se sustituyen en módulos, HTML y estáticos en dev/build/preview sin editar fuentes en ejecución. `scripts/origins.mjs` valida esquema, ruta, query, fragmento, slash final, orígenes iguales y HTTPS de producción. `npm run build:prod-example` crea ambos builds en carpetas ignoradas y verifica ausencia de localhost/marcadores y presencia de ambos orígenes en manifiestos, políticas, puentes y red. Netlify quedó preparado en dos TOML; los `_headers` existentes se conservaron.
- **I2:** estados estables `active`, `deny-all` e `inactive`. Plan con forma inesperada hace la guardia inactiva y ninguna llamada posterior pasa. Los textos ES/EN describen el motor y los controles protegidos; la UI deshabilita controles del motor y el botón de testigos. `guard-state.test.js` comprueba la relación entre estado y controles.
- **I3:** `record()` devuelve persistencia; una escritura/decisión permitida sin registro se bloquea con `log-unavailable`. El motor audita decisiones permitidas, incluidas lecturas, para que un fallo de almacenamiento también las detenga. Bloqueos no persistidos enseñan aviso en resultado, testigos y últimas decisiones. Se cubren fallo de cuota, bloqueo, recuperación y capa 1.
- **I4:** verde acotado sin cobertura cruzada válida; verde fuerte solo si el DID principal cargado tiene cobertura coincidente. La cobertura se calcula solo con heads que coinciden. Los códigos de ruptura se traducen ES/EN y la tabla traduce issuer/seen head.
- **m1:** marca de observación solo en spans `agent`/`tool`; eventos remotos no reciben la atribución. **m2:** reintento ante `ConstraintError`. **m3:** tests de capa 1 y rotación de identidad extraíble. **m4:** el loader y la decisión rechazan `default` distinto de `deny`. **m5:** recibos que contradicen la cadena no aportan cobertura. **m6:** tres páginas indican fallo de copia y seleccionan el valor completo. **m7:** guardia etiquetada como simulada. **m8:** botones identificados como arnés que confirma automáticamente. **m10:** etiquetas de guardia y heads traducidas.

## Partes A–C

- **A:** API ESM sin dependencias y con configuración inyectada documentada en `docs/INTEGRATION.md`; formato, guardia y niveles en `docs/FORMAT.md`. Funciones de alteración/re-escritura están marcadas demo-only. Se actualizó la propuesta pre-publicación sin borrar ni mover archivos. El build continúa generando la copia del núcleo del par.
- **B:** reporte JSON + Markdown generado enteramente en el navegador a partir del export real, recibos, política, hash registrado y resultado de verificación. Incluye inventario, periodo, conteos, decisiones, cobertura, primera ruptura, campos no disponibles, correspondencia orientativa y avisos. Aplica la redacción de export; test con canario BYOK.
- **C:** hero ES/EN explica problema, funcionamiento y diferencial, con accesos a demo, verificador y reporte. El enlace de código se omitió porque no hay URL pública. La herramienta CUA no estuvo disponible (`browser access host is unavailable`); no pude hacer una inspección visual interactiva a 1280/390 px.

## Verificación

- Base antes del trabajo: `npm test` 86/86; `npm run build` y `npm run build:partner` OK.
- Resultado actualizado de Vitest: **99/99** en 15 archivos.
- `npm run build`, `npm run build:partner` y `npm run build:prod-example`: OK. Build parametrizado confirmó cero `localhost:5173`, `localhost:5174` y marcadores en ambos artefactos, y presencia de orígenes HTTPS ejemplo.
- `build_network.mjs --check` del upstream actual en ambos sitios: exit 0; avisos de `cruse` ausente y `allowed_peers` del par sin herramienta outbound (origen de entrada). `check_partner.mjs` en ambas direcciones: OK.
- `npm run e2e`: **bloqueado/fallido** durante `engine.run()` del turno mock, con timeout CDP de 60 s. No emitió excepciones de runtime; los casos añadidos de I2/I3/I4 no llegaron a ejecutarse dentro del E2E. Requiere diagnosticar ese flujo antes de declarar E2E verde.
- HEAD de upstream comprobado de forma read-only: `287d599e180256b79786e30e5a435ef6de88050e`. Hash agregado de runtime upstream: `62383a8485fa1e88fb13051ff06bc1b702a38d40f7102297179cbdfcb1919af2`. El runtime vendorizado queda intacto en el pin anterior `59efd72`, hash agregado `4a96486855b6408e7c2fc7cb7b39f3f4ff065bea5fc33fe9640da8a3dc9a6a8f`; las dos copias locales son idénticas.
- Secretos: suite de redacción/canario y `language.test.js` pasan; no se añadieron dependencias.

## Pendiente / desviaciones

- E2E del runtime y comprobación visual interactiva en Chrome deben repetirse tras resolver la disponibilidad de navegador/flujo del turno mock. El acceso CUA del entorno no estuvo disponible.
- Upstream avanzó después del pin del runtime. No se actualizó la copia vendorizada por instrucción.
- Aseo pre-publicación, `x-rastro` upstream y despliegue siguen fuera del alcance y requieren aprobación explícita. Nada fue desplegado, publicado o empujado.

## Cómo verificar

```bash
npm test
npm run build
npm run build:partner
npm run build:prod-example
npm run e2e
```

## Archivos fuera de mi propiedad

No aplica: sesión única sobre `main`, autorizada por el usuario. No se editaron los runtimes vendorizados. `docs/reviews/review-prompt-02.md` y `prompts/prompt-03-produccion-p1.md` eran archivos de entrada sin seguimiento y se conservaron.

## Resumen para revisión

1. Cerré I1–I4 y m1–m10 prioritarios con cobertura unitaria; Vitest queda en 99/99.
2. Los orígenes de ambos sitios se parametrizan y validan para builds locales y HTTPS.
3. El build parametrizado elimina localhost y marcadores y confirma las ubicaciones esperadas.
4. La guardia distingue `active`, `deny-all` e `inactive` y falla cerrado ante errores de auditoría.
5. El verificador separa verde acotado y fuerte; no suma recibos que contradicen heads.
6. Añadí documentación pública del formato/integración y reporte de evidencia JSON/Markdown bilingüe.
7. Actualicé la landing y la propuesta pre-publicación; no moví ni borré archivos.
8. Ambos validadores upstream de red salen 0 y ambos `check_partner` salen OK.
9. E2E sigue sin cerrar: timeout durante el turno mock; la inspección CUA también quedó bloqueada por el host.
10. Runtime vendorizado intacto e idéntico; upstream está en `287d599`; sin deploy, push, publicación o issue.
