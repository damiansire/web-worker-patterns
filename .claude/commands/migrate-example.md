---
description: Suma un ejemplo de Web Worker al dominio neutral y al theme (pipeline punta a punta con loop de design-review).
argument-hint: <id-del-ejemplo> (p.ej. 17-mi-patron), o vacío para proponer uno
arguments: [id]
allowed-tools: Read, Edit, Write, Grep, Glob, Bash, Agent
---

# Sumar ejemplo: `$id`

Codifica el pipeline por-ejemplo que ya repetimos en los ejemplos 04–13. Seguilo en orden;
no saltees el loop de design-review. La **regla de oro** manda: el dominio se escribe una
vez en `core/`, la presentación vive en `themes/`. `core/` NUNCA importa de `themes/`.

## 0. Encuadre
- Los ejemplos del registry ya tienen su pantalla: esto es para sumar uno nuevo. Si no vino un
  id, tomá el número que sigue en `src/app/core/domain/examples/examples.registry.ts` y proponé
  un nombre.
- Decidí el `DemoKind` (o si hace falta uno nuevo).
- Anotá el plan antes de tocar código.

## 1. Dominio (se escribe UNA vez, en `core/`)
1. **Worker neutral**: `core/domain/workers/<nombre>.worker.ts`, con nombre por lo que hace.
   Extraé la lógica pura a `<nombre>.worker.logic.ts` para poder testearla sin Worker real (jsdom
   no los soporta). El worker queda como cáscara fina sobre la lógica pura.
2. **Service**: `core/services/<algo>-demo.service.ts`, `@Injectable({ providedIn: 'root' })`,
   estado en **signals**. Seam de tiempo inyectable (`clock`) para los specs. El estado vive en el
   servicio, y la demo lo limpia al irse (`DestroyRef.onDestroy` → `reset()`): así no queda un
   worker corriendo.
3. **DemoKind**: si el ejemplo no encaja en una variante existente, sumá el literal a la
   union en `core/domain/examples/example.model.ts`.
4. **Registry**: entrada en `examples.registry.ts` con `workerFactory`/`sharedWorkerFactory`
   y los snippets de código neutrales que muestra el code-block.
5. **Test de dominio (antes de UI)**: spec del `.worker.logic.ts` y/o del service con un
   fake-worker. Si tocaste dominio, hay test que lo cubre, y pasa
   (`npx ng test --include <ruta del spec>`). `npm test` entero recién queda verde al terminar el
   paso 3: con el ejemplo en el registry, los tests ya piden su nivel y su misión.

## 2. i18n (contenido neutral)
- Agregá `examples.$id.*` a `public/i18n/es.json` (único idioma registrado hoy;
  `availableLangs` en `src/app/app.config.ts`). El contenido educativo es neutral; lo que dicen
  los personajes es del theme y va en su código.

## 3. Presentación (theme `default`)
- Sumá el `@case ('<DemoKind>')` en `default-example-layout.component.ts` y lo demás que pide un
  ejemplo: nivel, dibujo, frases, historieta, misión y código en Angular. La lista está en el README
  («Adding a New Example»); `npm test` nombra casi todo lo que falta, menos la demo y el dibujo.
- Visualización **sin colores/fuentes literales**, siempre tokens semánticos (`--surface`,
  `--ink`, `--accent`, `--thread-*`): así el switch de theme se ve correcto sin tocar el layout.
- Criterio clave: **la visualización enseña el concepto SIN leer el código**.

## 4. Loop de design-review (NO opcional)
Construir → `[design-review ⇄ corregir]*` → terminado.
1. Si tenés configurado un subagente revisor de diseño (no viene en este repo),
   invocalo: debe ser read-only, sacar captura real con Playwright y criticarla (jerarquía,
   contraste, estados vacío/disabled/hover, y si enseña el concepto). Sin ese agente, hacé el
   mismo chequeo a mano: serví la app (`npm start`), capturá la pantalla del ejemplo y mirala;
   después de cada cambio, otra, y comparalas.
2. Aplicá lo que marque (o lo que veas) como bloqueante (los nits de gusto no bloquean).
3. Repetí hasta veredicto **`LISTO`**. Tope ~3–4 vueltas; si no converge, escalá al usuario.

## 5. Gates de "hecho" (todos verdes antes de cerrar)
- Los gates de `AGENTS.md`, con el conteo de tests del README actualizado.
- Captura: sumá el id a la lista de `scripts/shots-all.mjs` y corré `npm run screenshots`, con
  `npm start` corriendo (borra `docs/screenshots/` y la hace de nuevo; no se versiona).

## 6. Commit
- Un commit por paso lógico (ver `CLAUDE.md`), en inglés, estilo Conventional Commits, y entra
  por PR.
- **Sin atribución a Claude/Anthropic** en el mensaje (convención del repo).
- Usá heredoc con `EOF` entre comillas simples para evitar la sustitución por backticks.

> Recordá: antes de captura/review, si el dev server muestra un overlay de error de Vite que
> el build/tsc NO reproducen, es HMR stale → reiniciá `ng serve`.
