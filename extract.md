# Open Agentic Web Challenge (Cognizant, Devpost) — extract

**Resumen:** construir un "sitio web agéntico" abierto (open source) conforme a la *Minimum Viable Specification for a Worldwide Agentic Web* (perfil 0.2, 6 nov 2026): agentes que corren en el navegador, se descubren entre sitios y se enlazan con consentimiento.

## Fechas (America/Guatemala)
- Envíos: abrió mié 11 nov 2026 22:00 GT → **cierra lun 11 ene 2027 10:00 GT**
- Jurado: 11 ene 12:00 GT → 18 ene 19:00 GT · Ganadores: ~mar 19 ene 2027 10:00 GT

## Formato / elegibilidad
- Online, público. Individuos mayores de edad, equipos u organizaciones. Todos los países salvo excepciones estándar (Brasil, Quebec, Rusia, Crimea, Cuba, Irán, Corea del Norte, sancionados por OFAC) → **Guatemala elegible**.
- ~1101 participantes al 17 nov.

## Stack / reto
- Spec: https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md
- Red de agentes en Neuro SAN HOCON/JSON (data-only), runtime JavaScript en el navegador, MCP para herramientas, manifiesto `agent-manifest.json`, peer-link y **peer-policy**, CORS, hosting HTTPS estático, inferencia por defecto del sitio + BYOK opcional.
- La spec incluye una **frontera de confianza** explícita: consentimiento, CORS, filtrado de contexto privado y límites de ejecución ("un sitio enlazado no puede quedarse con la credencial del usuario").
- Referencias: neuro-san-studio, NANDA Index (descubrimiento/identidad/confianza de agentes), Mozilla Otari (router de LLM, créditos).
- Ejemplos del organizador: "agentify" un sitio, **herramienta para que los agentes se encuentren o confíen entre sí**, o componente reutilizable.

## Entregables
- URL pública del sitio con: `.json` conforme que describe la red, archivo `runtime`, interfaz para usuarios/agentes, (opcional) UI de configuración de LLM/llaves; la red debe interactuar con el sitio y opcionalmente con otros sitios agénticos.
- Descripción, capturas, **video < 2 min en YouTube, mostrando el navegador y con el participante explicando (no generado por IA)**.
- Si usa Otari: correo de la cuenta + un problema encontrado.
- Opcional: herramientas extra compartidas con la comunidad (cuentan para "Potential Impact").

## Premios
1.º $5,000 + $1,500 crédito Otari · 2.º $3,000 + $750 · 3.º $2,000 + $500 · premio empleados (solo crédito). Total $10k cash.

## Jurado / criterios
Babak Hodjat (Chief AI Officer, Cognizant), Ramesh Raskar (MIT, Project NANDA), Risto Miikkulainen (UT Austin).
Criterios: implementación técnica (uso de la spec), diseño (producto completo), impacto potencial (problema real + audiencia real; herramientas compartidas), calidad de la idea.

## Gaps
- Spec es borrador 0.2 y puede cambiar durante el reto.
- Obliga a publicar todo open source (instrucciones de agentes públicas por diseño).

## Fuentes (oficiales)
- https://cognizant-agenticweb.devpost.com/ (overview, rules, resources) — leído 17 nov 2026
- GitHub cognizant-ai-labs/agentic-web (spec)
