# Mastering Web Workers

| Field            | Value                                                          |
| ---------------- | -------------------------------------------------------------- |
| **Status**       | Stable, with one caveat (see the note on **example 12** below) |
| **Last updated** | Tuesday, 29 September 2026                                     |

> **Note on example 12 (SharedArrayBuffer).** It needs cross-origin isolation
> (`COOP`/`COEP`), and GitHub Pages can't send custom response headers. The app
> ships a service-worker shim ([`public/coi-serviceworker.js`](public/coi-serviceworker.js))
> that re-adds those headers client-side so `crossOriginIsolated` becomes `true`
> on the deployed demo. If isolation still isn't available, the example detects it
> at runtime and falls back to a clearly labelled simulated backend instead of
> failing silently. See [example 12](#advanced) for detail.

[![Angular](https://img.shields.io/badge/Angular-22-DD0031?style=flat&logo=angular&logoColor=white)](https://angular.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0.3-3178C6?style=flat&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

Interactive educational platform about **Web Workers** built with **Angular 22**. It ships **16 progressive examples** with live demos and real thread visualization, told as a **story in levels**: `main` (the main thread, a living character) and the workers act each pattern out in an animated scene, and you clear a level by playing it. The UI is in **Spanish**, and the presentation is a **swappable theme layer**: today a single theme (`default`), with the engine kept generic so more themes (and languages) can be added without touching the domain.

**▶ Live demo: [damiansire.github.io/web-worker-patterns](https://damiansire.github.io/web-worker-patterns/)**

## Quick Start

**On any system (Windows, macOS, Linux):**

```bash
git clone https://github.com/damiansire/web-worker-patterns.git
cd web-worker-patterns
npm run dev
```

`npm run dev` checks Node.js (≥18) and npm (≥9), installs dependencies if needed, and starts the server at `http://localhost:4200`.

Alternatives:

- **Just start** (if you already ran `npm install`): `npm start`
- **Windows:** double-click `scripts/start/start.bat`, or in a terminal: `npm run dev`
- **macOS/Linux:** in a terminal: `./scripts/start/start.sh` or `npm run dev`

Open `http://localhost:4200` in your browser.

## Included Examples

The 16 examples are organized into 5 categories by concept. The grouping below mirrors `src/app/core/domain/examples/examples.registry.ts`, the single source of truth.

### Understanding

| #   | Example                          | Description                                                                                               |
| --- | -------------------------------- | --------------------------------------------------------------------------------------------------------- |
| 01  | **Counter with setInterval**     | How `setInterval` and the event loop work: the baseline to grasp before workers.                          |
| 02  | **The main thread & event loop** | One thread runs JS, layout, paint and input; a 50 ms task freezes everything.                             |
| 16  | **Compositor vs main**           | The compositor thread keeps `transform`/`opacity` animations smooth even while the main thread is frozen. |

### Communication

| #   | Example                 | Description                                                               |
| --- | ----------------------- | ------------------------------------------------------------------------- |
| 03  | **Basic communication** | The "Hello World" of workers: `postMessage` in both directions.           |
| 08  | **SharedWorker**        | One worker instance shared across tabs/panels, all seeing the same state. |

### Optimization

| #   | Example                  | Description                                                                            |
| --- | ------------------------ | -------------------------------------------------------------------------------------- |
| 04  | **Offload heavy work**   | Fix an old photo on a worker so the UI stays responsive: compare both side by side.    |
| 07  | **Transferable objects** | Pass an `ArrayBuffer` zero-copy; the sender's buffer is left detached.                 |
| 10  | **Worker pool**          | A fixed pool of N workers drains a task queue (4 workers, 8 tasks).                    |
| 14  | **OffscreenCanvas**      | A worker owns the canvas and animates it: smooth even when the main thread blocks.     |
| 15  | **The cost of cloning**  | Measure how long copying a message keeps `main` busy, by size and by number of pieces. |

### Management

| #   | Example                     | Description                                                                               |
| --- | --------------------------- | ----------------------------------------------------------------------------------------- |
| 05  | **Error handling**          | A worker error reaches the main thread by itself; for a silent worker it needs a clock.   |
| 06  | **Lifecycle & termination** | Create, run and `terminate()`: the in-flight step is lost and the worker can't be reused. |
| 09  | **Limits of parallelism**   | `navigator.hardwareConcurrency` caps real parallelism; beyond it, workers share cores.    |

### Advanced

| #   | Example                  | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| --- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 11  | **Backpressure**         | A search box that asks a worker on every letter: send them all and yours waits behind the old ones, or keep only the newest and it arrives right away.                                                                                                                                                                                                                                                                                                                                                                                                  |
| 12  | **SharedArrayBuffer**    | Two workers write to the _same_ memory: without turns they step on each other, and with `Atomics` they don't. Needs cross-origin isolation (`COOP`/`COEP`). GitHub Pages can't send those headers, so the app registers a service-worker shim ([`coi-serviceworker.js`](public/coi-serviceworker.js)) that adds them client-side and makes `crossOriginIsolated === true` on the deployed demo. If isolation is still unavailable, the demo detects it at runtime (`crossOriginIsolated`) and shows a labelled _simulated backend_ instead of breaking. |
| 13  | **Graceful degradation** | Fall back to the main thread when there is no `Worker`, or when it doesn't start.                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |

## The story in levels

The app reads like a course you play. The home page is already a scene: `main` juggles under a heavy box, next to a rope with a sign that says not to pull it (pull it, and the page really stops for a bit over a second), and one button takes you to what comes next, at the very step where you left it. One button away, in a drawer that opens over the screen so that the scene has all the room, the **list** of everything there is to play: the levels, the four lessons that are enough to use a worker, the ones that go further, and the ones to look up the day you need them. Each says how long it takes and how it is going: done, half done, or "this one is next". Nothing is locked. The first level, _Meet main_, is a conversation: `main` talks in a bubble, your answers are actions in the scene, and the talk goes on by itself; it only waits for the one touch you make while he is busy. Each of the other levels is a short play you take part in, on a **stage** (an SVG + GSAP scene where `main` and the workers are characters) with a little window next to them called **your page**. A heavy box hangs over `main` and you let it go: the work is real, so the page really stops for a couple of seconds. The window ices over, `main` stays beside it, busy, and your taps wait; when he is back, each one shows how long it waited (measured from `event.timeStamp`). Then a real worker walks in and does the same job, up to the same number, while `main` answers you at once. Under the stage, two bars draw what each thread did. The talk goes on by itself and the **code** of what happened comes in at the end, whole and still. Progress is saved locally, and two open tabs share it. Every scripted level gives the same **three stars**: it happened to you, you saw it fixed, and you gave the next box to the right one. None of them asks you to be fast, and `main` himself asks for the one you are missing, one tap away. With the twelve stars comes a real **end**: what you did, in numbers; one more thing (`main` gets stuck for real copying lots of little objects for a worker, within a limit of time and memory that is measured on your device); and a file to take home, [`mi-primer-worker.html`](public/mi-primer-worker.html), with a worker that runs when you double-click it. Whoever wants to can build it first, out of five shuffled strips of paper: each one that is placed happens in the room, so what is still missing shows.

Chapter 1 (_Understanding_: 01, 02, 16) plus a prologue are the **levels** you play. The other 13 examples are **lessons**: always open from the index, in any order. Each one starts with something to try, with `main` sitting on its edge and a mission of about five words that ticks itself when you do it; the explanation, the code and the words it uses are one tap away.

**JavaScript or Angular.** All the code on screen, in levels and lessons, is plain JavaScript with no framework, and a switch turns it into Angular: a standalone component or service with signals that creates the worker and closes it when it is destroyed. The files that do not change (the workers) are marked as such, and the choice is remembered. The Angular version of each lesson lives next to its snippets, in `core/domain/examples/snippets/*.angular.ts`. The list of levels lives in [`story.levels.ts`](src/app/themes/default/story/story.levels.ts), where "next" goes in [`story.next-step.ts`](src/app/themes/default/story/story.next-step.ts), the star rules in [`story.stars.ts`](src/app/themes/default/story/story.stars.ts) and the save format in [`story.save.ts`](src/app/themes/default/story/story.save.ts) (all pure, unit-tested); what happens in each level, and the engine that plays it, in [`story/level/`](src/app/themes/default/story/level/).

## Visual Themes

The domain is skinned by a theme layer. Today there is **one theme**, `default`: "paper and ink" (cream paper, JetBrains Mono everywhere, hairline cards, ink-outlined pieces with a hard drop shadow, flat pastel fills), drawn from the semantic token contract plus its own `--pp-*` palette and a small kit of global pieces (`pp-card`, `pp-btn`, `pp-tag`...). The `midnight` (dark palette) and `rpg` (the journey as a game) themes were retired on 2026-11-08 to focus on a single experience; what the game proved (missions with a path that hurts, progress saved locally) lives on in the neutral `core/domain/learning` layer. The theming engine is still generic: a theme provides a shell, home, example layout, UI primitives and a thread visualizer, and is registered as a data-driven `ThemePack`. Adding a theme is adding entries to the registry, **without the domain ever knowing a theme exists**.

## Project Architecture

The golden rule: **the domain is written once; the presentation is a swappable theme layer.** `core/` is theme-neutral and **never** imports from `themes/`. The full rationale lives in [`ARQUITECTURA-multi-theme.md`](ARQUITECTURA-multi-theme.md).

```
src/app/
├── core/                       # Neutral domain: knows nothing about themes
│   ├── domain/
│   │   ├── workers/            # Real Web Workers + pure *.logic.ts (unit-tested)
│   │   ├── examples/           # examples.registry.ts (source of truth) + code snippets
│   │   └── learning/           # The journey as a game: vocabulary, missions, progress (pure)
│   ├── services/               # Per-example demo services (signals-based)
│   ├── i18n/                   # Transloco loader
│   ├── styles/                 # Shared SCSS (_buttons, _containers, _example-layout)
│   └── utils/                  # Helpers (code-snippet.helper)
├── theming/                    # Theme registry, service, guard, token contract
├── ui-contracts/               # Interfaces every theme primitive must satisfy
├── ui-primitives/              # Theme-agnostic primitives (charts, language switcher)
├── themes/                     # Presentation: one folder per theme
│   └── default/                # The only theme (full token-driven presentation)
│       ├── shell/  story/  example-layout/  primitives/  styles/
├── app.routes.ts              # Routes generated from the examples registry
└── app.ts                     # Root component

public/i18n/                    # es.json (UI + per-example content)
```

### Adding a New Example

A new example is **one neutral domain definition** rendered by the active theme. In short:

1. Add the worker in `core/domain/workers/` (+ a pure `*.logic.ts` with a unit test) and its code under `core/domain/examples/snippets/`: plain JavaScript in `*.snippets.ts`, and how each file reads in Angular in `*.angular.ts` (listed in `angular-code.ts`).
2. Register it in `core/domain/examples/examples.registry.ts` (`id`, `order`, `category`, `demo`, `workerFactory`).
3. Add the educational content (title, mission, summary, glossary, takeaways) to `public/i18n/es.json`.
4. Draw its demo in a component of its own (`example-layout/demos/` in the theme) and add it to the `@switch` of the example layout.

Routes, navigation and the home page update automatically from the registry.

## Tech Stack

- **Angular 22**: Standalone components, Signals, zoneless change detection (opt-in via `provideZonelessChangeDetection()`), esbuild-based build
- **TypeScript 6.0.3**
- **SCSS**: Semantic design tokens (`--surface`, `--ink`, `--accent`, `--thread-*`) per theme
- **@jsverse/transloco**: Runtime i18n (ES; engine ready for more languages)
- **highlight.js**: Syntax highlighting for code blocks
- **Vitest**: Unit tests (<!-- METRICS:TESTS -->892<!-- /METRICS:TESTS --> tests across the pure domain logic, the services and the themes)
- **dependency-cruiser**: Enforces the `core/ ⇏ themes/` boundary
- **Web Workers API**: Dedicated Workers, SharedWorker, Transferable Objects, SharedArrayBuffer + Atomics, OffscreenCanvas

This project uses Angular's built-in worker support (`@angular/build` / esbuild). Other setups use [worker-plugin](https://github.com/GoogleChromeLabs/worker-plugin) (webpack), [rollup-plugin-off-main-thread](https://github.com/surma/rollup-plugin-off-main-thread), or Parcel's native worker support.

## Performance benchmark

Clone cost is the thesis behind example 15: sending a payload across threads
doesn't cost "crossing the thread" (that's sub-millisecond): it costs
serializing and rebuilding the object graph, and that grows with size. Measure it
yourself with the platform's own `structuredClone` (the same algorithm
`postMessage` uses underneath):

```bash
npm run bench
```

Sample run (illustrative: numbers depend on your machine and Node version):

```
structured clone cost: median of 7 runs (Node v26.2.0)

  records |     JSON bytes |  clone ms
  --------+----------------+----------
     1000 |       38,666 B |     0.46
    10000 |      406,661 B |     4.51
    50000 |    2,122,226 B |    25.74
   200000 |    8,755,561 B |   171.98
```

The takeaway is the shape, not the exact numbers: clone cost scales with payload
size. When it hurts, transfer (zero-copy, example 07) instead of cloning.

## Angular Version

This project targets **Angular 22** with `@angular/build` and a dedicated `webWorkerTsConfig` for worker bundles.

If you are upgrading from an older major version, use the Angular update tool and follow the official migration guidance:

```bash
ng update @angular/core @angular/cli
```

Then:

- **Zoneless (opt-in)**: Angular is not zoneless by default; this app enables it with `provideZonelessChangeDetection()` in `app.config.ts` (which is why it ships no zone.js in polyfills). It relies on Signals and `computed()` for change detection.
- **Tests**: `tsconfig.spec.json` excludes `**/*.worker.ts`, so worker files are not compiled with the DOM `Window` type.
- **Build**: `@angular/build` is the standard builder and bundles the app with esbuild.

## Available Scripts

```bash
npm run dev            # Checks Node/npm, installs deps if needed and starts the server (all platforms)
npm start              # Dev server at localhost:4200 (requires a prior npm install)
npm run build          # Production build
npm test               # Gate: ESLint + ng build + unit tests (Vitest)
npm run test:e2e       # Real-browser gate: the production build served under a sub-path, as on Pages
npm run lint           # ESLint: no-console, mandatory OnPush, keyboard a11y
npm run format         # Format the code with Prettier
npm run format:check   # Check formatting without writing (CI gate)
npm run lint:boundaries# Enforce the golden rule (core/ ⇏ themes/)
npm run lint:style     # House style: no em dashes anywhere in the repo
npm run bench          # Reproducible structured-clone cost benchmark (example 15)
```

Quality gates (lint, build, format, tests, boundaries, house style and the real-browser e2e) run on every push/PR via [CI](.github/workflows/ci.yml) and as a local git pre-commit hook, independent of your editor. ESLint enforces the invariants the repo preaches: `no-console` in the lib, `ChangeDetectionStrategy.OnPush` on every component (the app is zoneless), and keyboard a11y in templates. See [`AGENTS.md`](AGENTS.md) and [`docs/AI-PROCESS.md`](docs/AI-PROCESS.md).

## Language

The application UI is in **Spanish**, served via [Transloco](https://jsverse.github.io/transloco/). Content lives in:

- `public/i18n/es.json`: UI text **and** the educational content for every example

The i18n engine is kept generic: adding a language is adding its JSON in `public/i18n/`, its entry in `LanguageService`, and its code to `availableLangs` in `app.config.ts`. The neutral `LanguageSwitcherComponent` is ready to re-mount once there is more than one.

## Privacy

The published demo sends one page view per screen to [GoatCounter](https://www.goatcounter.com/): the path, the page title, the referrer and the screen width. No cookies and no third-party script: it is a `sendBeacon` to the count endpoint, the only external host the CSP allows. It only runs on the GitHub Pages deploy; local, e2e and self-hosted builds send nothing. See [`page-view.logic.ts`](src/app/core/analytics/page-view.logic.ts).

## Documentation

- [Docker Guide](DOCKER.md): Run the project with Docker
- [Docker Guide (ES)](docs/DOCKER.es.md) | [Docker Guide (PT)](docs/DOCKER.pt.md)
- [Multi-theme architecture](ARQUITECTURA-multi-theme.md): The design source of truth
- [AI process](docs/AI-PROCESS.md): Gates, design-review loop, tooling

### Further reading

- [Use web workers to run JavaScript off the browser's main thread](https://web.dev/articles/off-main-thread) (web.dev): Why off-main-thread architecture helps Core Web Vitals (INP, LCP) and reduces main-thread contention.
- [Comlink](https://github.com/GoogleChromeLabs/comlink): Use workers without writing `postMessage` by hand; expose an API that returns promises. This repo uses the native API to teach the fundamentals.
- [PROXX](https://github.com/GoogleChromeLabs/proxx): Case study: Minesweeper clone with game logic in a worker and rendering on the main thread; see the web.dev article for the tradeoffs (reducing risk and improving UX rather than raw speed).

## License

MIT
