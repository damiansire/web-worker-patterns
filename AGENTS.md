# AGENTS.md

Guía para **cualquier** asistente de IA o editor (Claude Code, Cursor, GitHub Copilot,
Codex, Zed, Gemini, Jules…). Este archivo es un **puntero**, no la fuente de verdad: las
reglas se escriben una sola vez y acá solo se resumen para que ninguna herramienta las ignore.
La excepción es la lista de gates, que es la de acá. El README también los nombra: uno nuevo se
anota en los dos.

Leé, en este orden:

1. `ARQUITECTURA-multi-theme.md`: el diseño (fuente de verdad).
2. `CLAUDE.md`: cómo trabajar (fases, convenciones de código).
3. `docs/AI-PROCESS.md`: loop de design-review, hooks, tooling.

## Estado actual (un theme, un idioma)

Hoy el repo corre con **un solo theme** (`default`) y **un solo idioma** (`es`). Ver
`src/app/theming/theme.registry.ts`. El motor de theming queda **genérico**: sumar un theme es su
`ThemePack` en el registry y sus tokens y estilos en `src/styles.scss`, sin tocar el dominio; antes
del segundo hay que arreglar las rutas y un gráfico compartido (§9 y §6 de
`ARQUITECTURA-multi-theme.md`). El i18n cubre solo la explicación de las lecciones (su JSON,
`LanguageService` y `availableLangs`): lo que dice el juego está en español en el código.
(Antes convivían 5 themes y 3 idiomas; se consolidó a uno de cada uno, después se sumaron
`midnight` y `rpg`, y el 2026-11-08 se volvió a uno solo para concentrarse en una historia
por niveles.)

Los textos del juego tienen límites de palabras que son tests (`level.scripts.spec.ts`,
`lesson-lines.spec.ts`, `lesson-texts.spec.ts`, `lesson-comics.spec.ts`): si tocás uno, corré
`npm test`. Están en el código del theme (`themes/default/story/` y `example-layout/`); en
`public/i18n/es.json` está la explicación de cada lección. La clave `learning` de `es.json` quedó
del theme `rpg` y ninguna pantalla la muestra, aunque un test la sigue cuidando: de
`core/domain/learning` la app usa solo las misiones y el progreso.

`packages/worker-patterns-core` es `@worker-patterns/core` (pool, memoria compartida y RPC, sin
Angular): la app lo importa, sus tests corren con `npm test` y todavía no está publicado en npm.
`src/app/agent-tools/` son las herramientas WebMCP para un agente de IA en el navegador.

## La regla de oro (no negociable)

> El dominio se escribe una vez. La presentación es un layer de theme intercambiable.

- Todo lo neutral (workers reales, registry de ejemplos, un servicio por demo, i18n) vive en
  `core/` y **no conoce los themes**.
- `core/` **NUNCA** importa nada de `themes/` ni de `ui-primitives/`, y `ui-contracts/` tampoco. La
  dependencia va en un solo sentido.
- La lógica de Web Workers vive en `core/domain/workers/`, **nunca** dentro de un theme.

## Gates antes de cerrar cualquier cambio

En tu máquina, solo lo que toca el cambio:

```bash
npx ng test --watch=false --include <spec>    # un spec o una carpeta
npx eslint <archivos>                         # 0 errores, 0 warnings nuevos
npx prettier --check <archivos de src/>       # `--write` arregla
npm run lint:boundaries                       # hace cumplir la regla de oro; se auto-verifica
npm run lint:style                            # ninguna raya larga (U+2014), tampoco en los .md
```

La app importa `packages/worker-patterns-core` ya compilado: la primera vez, y cada vez que lo toques,
`npm run build --workspace packages/worker-patterns-core`. Sus tests, con `npm test` y el mismo `--workspace`.

La suite entera corre en GitHub Actions, sobre la rama: el **CI** (`.github/workflows/ci.yml`) corre en
cada PR, también en borrador, y en cada push a `main` el formato, el lint, todos los tests, el build y
`npm run test:e2e`, en un navegador real. Abrí el PR en borrador, esperá con `gh pr checks --watch` y
marcalo con `gh pr ready` cuando esté en verde. Si algo da rojo, en tu máquina se corre solo eso.
Un warning del build no da rojo: mirá en el registro de ese paso que no haya uno nuevo.

Si sumaste o sacaste tests, el CI falla en «Metrics drift check» y muestra el número real en el diff:
ponelo en el README.

Nada de esto depende de tu IDE/IA. El **git pre-commit** (`.githooks/`, se activa solo con
`npm install`, o con `npm run setup`) corre nada más que `lint:boundaries`.

A `main` se entra solo por PR, con los checks `gates` e `hygiene` en verde, y se mergea con rebase:
cada commit queda en `main` tal como está escrito.

## Tarjeta social

`public/tarjeta-social.jpg` es la `og:image` de `src/index.html`: la portada del curso,
capturada del dev server con `docs/tarjeta-social/capturar.mjs`. Si cambia la portada o el
título, hay que regenerarla.

## Atajos opcionales por herramienta (feedback temprano, no reemplazan los gates)

- **Claude Code**: comandos `/migrate-example` y `/review-pr` en `.claude/commands/`; hooks en
  `scripts/hooks/`, con su registro en `.claude/settings.hooks.sample.json`.
- **Cursor**: `.cursor/rules/`.
- **GitHub Copilot**: `.github/copilot-instructions.md`.
- **Google Antigravity**: lee este `AGENTS.md`; además hay regla nativa en `.agents/rules/`.

Convención del repo: los commits (Conventional Commits), los PR y los comentarios del código van en
inglés; los documentos, en el idioma que ya tiene cada uno. Los commits, **sin atribución a la IA**.
