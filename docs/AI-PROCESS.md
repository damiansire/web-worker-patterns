# Nuestro proceso de IA

Cómo trabajamos este repo con asistencia de IA. La fuente de verdad del **diseño** sigue
siendo `ARQUITECTURA-multi-theme.md`; la del **cómo trabajar**, `CLAUDE.md`. Este documento
hace explícito el *proceso* (gates, loops, tooling) para que sea repetible y no dependa de
la memoria de una sesión.

> Inspirado en patrones de [ECC](https://github.com/affaan-m/ECC) (el "agent harness OS").
> Tomamos los patrones, no la escala: nada de 262 skills ni 64 agentes. Lo que nos sirve y
> nada más.

## 1. Gates de verificación (no negociables)

Antes de cerrar cualquier cambio, todo verde. La lista está en `AGENTS.md`.

**El verificador se auto-verifica.** `lint:boundaries` corre por `scripts/lint/boundaries.mjs`,
que FALLA ruidosamente si el cruiser ve menos módulos que un mínimo fijo (`MIN_MODULES`): caza al que
no ve casi nada, no al que se pierde una parte. Por qué: al subir a TypeScript 6,
dependency-cruiser 16 dejó de parsear y empezó a cruzar **0 módulos en silencio**: el check
daba ✓ mientras la regla de oro quedaba sin vigilar. Un check que pasa sin revisar nada es
peor que uno que falla.

## 2. Loop de design-review (toda UI renderizada)

`construir → [design-review ⇄ corregir lo bloqueante]* → LISTO`

El loop usa un subagente revisor de diseño que no viene en este repo (cada quien configura el
suyo): es read-only, saca la captura real con Playwright, la mira y critica (jerarquía,
contraste, estados, y si enseña el concepto sin leer el código). Sin ese agente configurado,
el mismo loop se reproduce a mano: servir la app (`npm start`), capturar la pantalla del
ejemplo antes y después del cambio y compararlas hasta que no queden bloqueantes (las capturas no
se versionan, y `npm run screenshots` borra `docs/screenshots/` antes de sacar las nuevas). El
constructor aplica lo marcado; se re-revisa. Itera hasta `LISTO`. Tope ~3–4 vueltas; si no
converge, escalar. El crítico no edita: ojo fresco, sin sesgo de autor.

Esto es el patrón ECC de "subagentes con scope acotado" + verificación adversarial. Para
*código* (no diseño) el equivalente es correr varios lentes: correctitud, seguridad, a11y,
perf: anclados en la skill `angular-developer`, no un solo pase.

## 3. Aplicación multi-harness (no atada a una IA/IDE)

Lección ECC: la *aplicación* de las reglas no puede vivir dentro de un solo asistente. Si
los guardrails fueran solo de Claude Code, quien use Cursor/Copilot/Codex/Zed no quedaría
cubierto. Por eso hay **dos capas**:

**a) Vendor-neutral (la red real: se dispara con cualquier editor/IA):**
- **git pre-commit** (`.githooks/pre-commit`, activado por `npm run setup` / `prepare`): corre
  `npm run lint:boundaries` antes de cada commit. Es git, no depende del editor.
- **CI** (`.github/workflows/ci.yml`): los gates de `AGENTS.md` y el e2e en navegador real, en
  cada PR y en cada push a `main`. Backstop final aunque alguien no tenga el pre-commit local.
- **Deploy** (`deploy.yml`): no sale del push. Arranca cuando el CI termina verde en `main` y
  publica ese mismo commit; después `e2e-coi.yml` juega la lección 12 en el sitio publicado.
- `.gitattributes` fuerza LF en hooks/scripts: un `#!/bin/sh` con CRLF falla en Linux/CI.

**b) Por herramienta (feedback temprano, advisory: NO reemplaza a (a)):**
- **Claude Code**: hooks Node cross-platform en `scripts/hooks/` (patrón ECC "los hooks disparan
  en eventos"), registro opt-in en `.claude/settings.hooks.sample.json`:
  - `guard-regla-de-oro.mjs` (PostToolUse): apenas se escribió el archivo, avisa si hay un import
    `core/`→`themes/` o un `*.worker.ts` dentro de un theme.
  - `cleanup-scratch.mjs` (SessionEnd): barre los `wwp-*-tmp.*`.
- **Cursor**: `.cursor/rules/regla-de-oro.mdc`. **Copilot**: `.github/copilot-instructions.md`.
  **Antigravity**: `.agents/rules/regla-de-oro.md`.
- **Cualquier otro**: `AGENTS.md` (estándar cross-tool): puntero único a la fuente de verdad.

Regla DRY (patrón adapter de ECC): las reglas se escriben **una vez** y los archivos por
herramienta apuntan ahí. La verificación que manda es `npm run lint:boundaries`, la misma en el git
hook y en el CI. El hook de Claude es un aviso con un chequeo propio (los imports `core/`→`themes/`
de una línea y los `*.worker.ts` en un theme): no la reemplaza.

## 4. El pipeline por-ejemplo: `/migrate-example`

Los pasos para sumar un ejemplo están en el README («Adding a New Example»). `/migrate-example`
(`.claude/commands/migrate-example.md`) los corre con el loop de design-review y los gates, y
termina en un PR.

## 5. Research-first

Antes de implementar una API poco habitual (SharedArrayBuffer/Atomics, COOP/COEP,
transferables), traer la doc autoritativa primero, no cuando me trabo. Recursos cableados:

- **Angular CLI MCP** (`.mcp.json` / `.vscode/mcp.json`): `get_best_practices` y
  `search_documentation`, entre otras. **Configurado ≠ usado**: entra al loop real de
  desarrollo, no es decoración.
- **`.github/copilot-instructions.md`**: puntero a las reglas del repo y a la guía oficial que trae
  el Angular instalado.
- **Skill `angular-developer`** (del repo oficial `angular/skills`; no viene en este): referencias
  por tema (componentes, signals, DI, a11y, testing, routing). Arrancar cada tarea Angular
  preguntando qué referencia aplica.

## 6. Memoria / instincts

Si un patrón se repite o un bug nos costó, se escribe: no queda en la prosa de una sesión. La memoria
de Claude Code es de cada máquina (`~/.claude/projects/<proyecto>/memory/`) y no viaja con el repo: lo
que le sirva a cualquiera va a `CLAUDE.md` o al comentario del código, como el self-test de boundaries
en `scripts/lint/boundaries.mjs`.

## 7. Lo que NO copiamos de ECC

Su escala es para un meta-sistema multi-harness, no para una app: 262 skills, 64 agentes,
dashboard Tkinter, control-plane en Rust, motor de scoring de instincts. Sobredimensionado
acá. El valor para nosotros es selectivo: self-test del verificador, hooks de guardrail,
skills + reviewers especializados, research-first, memoria disciplinada.
