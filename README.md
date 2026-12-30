# Mastering Web Workers

| Field      | Value                                                          |
| ---------- | -------------------------------------------------------------- |
| **Status** | Stable, with one caveat (see the note on **example 12** below) |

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

Interactive educational platform about **Web Workers** built with **Angular 22**. It ships **16 progressive examples** with live demos and real thread visualization, told as a **story**: in the **levels**, `main` (the main thread, a living character) and the workers act the pattern out in an animated scene, and you clear them by playing; in the **lessons**, they sit on the edge of a demo you use. The UI is in **Spanish**, and the presentation is a **swappable theme layer**: today a single theme (`default`), with the engine kept generic so more themes can be added without touching the domain.

**▶ Live demo: [damiansire.github.io/web-worker-patterns](https://damiansire.github.io/web-worker-patterns/)**

## Quick Start

**On any system (Windows, macOS, Linux):**

```bash
git clone https://github.com/damiansire/web-worker-patterns.git
cd web-worker-patterns
npm run dev
```

You need a [Node.js version that Angular 22 supports](https://angular.dev/reference/versions). `npm run dev` checks Node.js and npm, installs dependencies if needed, and starts the server at `http://localhost:4200`. If your npm is newer than the one in `packageManager` ([`package.json`](package.json)), the install may also rewrite `package-lock.json`: leave it out of your commit. `git restore package-lock.json` undoes it, but the next `npm run dev` would install and rewrite it again: once restored, start with `npm start`.

Alternatives:

- **Just start** (if you already ran `npm install`): `npm start`
- **Windows:** double-click `scripts/start/start.bat`, or in a terminal: `npm run dev` (if PowerShell says that running scripts is disabled, `npm.cmd run dev`)
- **macOS/Linux:** in a terminal: `./scripts/start/start.sh` or `npm run dev`
- **Port 4200 taken?** `npm start -- --port 4300` (`npm run dev` always uses 4200)
- **On your phone** (same network): set the environment variable `WWP_HOST=0.0.0.0`, run `npm run dev` and open `http://<your-ip>:4200`

Open `http://localhost:4200` in your browser.

## Included Examples

The 16 examples are organized into 5 categories by concept. The grouping below mirrors `src/app/core/domain/examples/examples.registry.ts`. The game has its own order, groups and titles (`LEVELS`, in [`story.levels.ts`](src/app/themes/default/story/story.levels.ts)): on screen an example goes by its title, and its number is only in the address, for example `/t/default/example/12-shared-array-buffer`.

### Understanding

| #   | Example                          | Description                                                                                                                                                                      |
| --- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 01  | **Counter with setInterval**     | Two clocks, one on `main` and one on a worker: a heavy job stops only the first. And only `main` can touch the page.                                                             |
| 02  | **The main thread & event loop** | What you touch while `main` is busy waits in a queue, and the event loop takes one at a time. Cut the job in pieces and no touch waits long; what can't be cut goes to a worker. |
| 16  | **Compositor vs main**           | The compositor thread keeps `transform`/`opacity` animations smooth even while the main thread is frozen.                                                                        |

### Communication

| #   | Example                 | Description                                                        |
| --- | ----------------------- | ------------------------------------------------------------------ |
| 03  | **Basic communication** | The "Hello World" of workers: `postMessage` in both directions.    |
| 08  | **SharedWorker**        | One worker instance shared across tabs, all seeing the same state. |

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

The app reads like a course you play. The home page is already a scene: `main` juggles under a heavy box, next to a rope with a sign that says not to pull it (pull it, and the page really stops for a bit over a second), and one button takes you back to the last thing you opened, if you left it half done, or on to what comes next. Under it, a small door for whoever already knows what a worker is goes straight to the last level, _Seis cajas_ (Six boxes), where you decide from the first second. One button away, in a drawer that opens over the screen so that the scene has all the room, the **list** of everything there is to play: the levels, the four lessons that are enough to use a worker, the ones that go further, and the ones to look up the day you need them. Each says how it is going: done, half done, or "this one is next"; the rest say how long they take. Nothing is locked. The way in, _Un minuto_ (One minute), is played with your hands: whatever a visitor touches on a page falls on your desk as a card, you do them one at a time, and with something heavy in your hands the page doesn't answer and the row grows, until a violet hand offers to take the next one. Only at the end do you find out that you have been `main`. Each of the next four levels is a short play you take part in, on a **stage** (an SVG + GSAP scene where `main` and the workers are characters) with a little window next to them called **your page**. A heavy box hangs over `main` and you let it go: the work is real (an old photo to fix), so the page really stops for a couple of seconds. The window ices over, `main` stays beside it, busy, and your taps wait; in _La fila de main_ each one then shows how long it waited (measured from `event.timeStamp`). Then comes the way out, which depends on the level: a real worker fixes that same photo while `main` answers you at once, or keeps a clock that never stops, or you cut the box in pieces so that `main` can look up in between. Under the stage, two bars draw what each thread did. The talk goes on by itself and the **code** of what happened comes in at the end, whole and still. Progress is saved locally, and two open tabs share it. Every scripted level gives the same **three stars**, and none of them just for looking on: you got its last question right, you got it right the first time, and you won its hard round (two photos, clocks that must not stop, fewer cuts). Being wrong closes nothing: you see what comes of it and go on, and `main` keeps the star for a rematch, one tap away, with another box. None of them asks you to be fast, and what is missing is written next to its empty place. At the home and in every level, a "?" ties signs to the things in sight. With the three of them, the hard round is still there to be played, and `main` compares how it went with the last time. The last one, _Seis cajas_, asks for all of it: six jobs of the same page come down one at a time and you drag each one to whoever should do it (`main`, the worker, the scissors that cut it in pieces, or the bin). What happens next is real and measured, and your best round stays to be beaten. It is the **end** of the game too: the page takes off, `main` says how many times you touched him and blocked him in the whole game, and you can go for another round or for one more thing (`main` gets stuck for real copying lots of little objects for a worker, within a limit of time and memory that is measured on your device). Whoever wants to can build their first worker, out of five shuffled strips of paper: each one that is placed happens in the room, so what is still missing shows. It ends with a file to take home, [`mi-primer-worker.html`](public/mi-primer-worker.html), with a worker that runs when you double-click it. And _Conocé a main_ (Meet main), a slower conversation about the same things as the first level, stays in the list for whoever looks for it.

The **levels** are four that exist only in the story (_Un minuto_, _Conocé a main_, _Main y su malabar_ and _Seis cajas_) and examples 01, 02 and 16. The other examples are **lessons**: always open from the list, in any order, and four of them (03, 04, 05 and 06) are enough to use a worker. Each one starts with something to try, with `main` sitting on its edge and a mission of about five words that ticks itself when you do it; the explanation, the code and the words it uses are one tap away.

**JavaScript or Angular.** All the code on screen, in levels and lessons, is plain JavaScript with no framework, and a switch turns it into Angular: a standalone component or a service, with signals, that creates the worker and closes it when it is done or destroyed (a pool and a `SharedWorker` stay open for the whole app). The files that do not change (most of the workers) are marked as such, and the choice is remembered. The Angular version of each lesson lives next to its snippets, in `core/domain/examples/snippets/*.angular.ts`. The list of levels lives in [`story.levels.ts`](src/app/themes/default/story/story.levels.ts), where "next" goes in [`story.next-step.ts`](src/app/themes/default/story/story.next-step.ts), the star rules in [`story.stars.ts`](src/app/themes/default/story/story.stars.ts) and the save format in [`story.save.ts`](src/app/themes/default/story/story.save.ts) (all pure, unit-tested); what happens in each level, and the engine that plays it, in [`story/level/`](src/app/themes/default/story/level/) (three have their own: the first and the last, in [`story/trial/`](src/app/themes/default/story/trial/), and _Conocé a main_, in [`story/intro/`](src/app/themes/default/story/intro/)).

## Visual Themes

The domain is skinned by a theme layer. Today there is **one theme**, `default`: "paper and ink" (cream paper, JetBrains Mono everywhere, hairline cards, ink-outlined pieces with a hard drop shadow, flat pastel fills), drawn from the semantic token contract plus its own `--pp-*` palette and a small kit of global pieces (`pp-card`, `pp-btn`, `pp-bubble`...). The `midnight` (dark palette) and `rpg` (the journey as a game) themes were retired on 2026-11-08 to focus on a single experience; what the game proved (missions with a path that hurts, progress saved locally) lives on in the neutral `core/domain/learning` layer. The theming engine is still generic: a theme provides a shell, a home and an example layout, with its own UI primitives, and is registered as a data-driven `ThemePack`. Adding one is an entry in the registry and its tokens and styles in `src/styles.scss`, **without the domain ever knowing a theme exists**. Before the second one, the routes and a shared chart have to be fixed: §9 and §6 of [`ARQUITECTURA-multi-theme.md`](ARQUITECTURA-multi-theme.md) say why.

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
│   ├── presentation/           # Which example is open, with its texts and its code
│   ├── analytics/              # Page views of the published demo (see Privacy)
│   ├── i18n/                   # Transloco loader
│   └── utils/                  # Small helpers (storage, numbers and times, animation frames)
├── theming/                    # Theme registry, service, guard, token contract
├── ui-contracts/               # Interfaces every theme primitive must satisfy
├── ui-primitives/              # Theme-agnostic primitives (charts, language switcher)
├── themes/                     # Presentation: one folder per theme
│   └── default/                # The only theme (full token-driven presentation)
│       ├── shell/  story/  example-layout/  primitives/  styles/
├── agent-tools/                # WebMCP (experimental): an AI agent in the browser can list, read and open the examples
├── app.routes.ts              # Routes by theme: /t/:theme, example/:id
└── app.ts                     # Root component

public/i18n/                    # es.json (the text of each lesson)
packages/worker-patterns-core/  # @worker-patterns/core: a worker pool, a shared counter and an RPC, with no framework
```

The app imports `@worker-patterns/core` already compiled: `npm start`, `npm run build` and `npm test` compile it first. On a fresh clone, run one of them before `npm run watch` or `npm run test:e2e`.

### Adding a New Example

A new example is **one neutral domain definition** plus its place in the active theme. The registry alone is not enough, and `npm test` names most of what is missing. In short:

1. Add the worker in `core/domain/workers/` (+ a pure `*.logic.ts` with a unit test) and the service that its demo reads, in `core/services/` (state in signals, with its spec). The code on screen goes under `core/domain/examples/snippets/`: plain JavaScript in `*.snippets.ts`, and how each file reads in Angular in `*.angular.ts` (listed in `angular-code.ts`).
2. Register it in `core/domain/examples/examples.registry.ts`. Its fields are the ones of `WorkerExample` (`example.model.ts`); a new kind of demo also adds its name to `DemoKind`, in that same file.
3. Add its texts to `public/i18n/es.json`, under `examples.<id>` (`title`, `mission`, `summary`, `terms`, `takeaways`).
4. Draw its demo in a component of its own (`example-layout/demos/` in the theme) and add it to the `@switch` of the example layout. What `main` says goes in `example-layout/lesson-lines.ts`, and the comic that is seen before the code, in `example-layout/lesson-comics.ts`.
5. Give it its place in the game: its entry in `LEVELS` (`story/story.levels.ts`) and its drawing in `story/story.pictures.ts`. The list, the home and what comes next are built from `LEVELS`; without it, the lesson only opens by its address (`/t/default/example/<id>`).
6. Add its mission to `core/domain/learning/missions.ts`, and the texts of that mission to `es.json`, under `learning.missions.<id>`: no screen shows them today, but the tests ask for one per example.

No test notices a missing demo or a missing drawing: look at the lesson on screen. Two specs count the examples by hand and have to be raised: `lesson-texts.spec.ts` and `learning-progress.service.spec.ts`. With new tests, run `node scripts/update-metrics.mjs`: CI compares the count in this README.

## Tech Stack

- **Angular 22**: Standalone components, Signals, zoneless change detection, esbuild-based build
- **TypeScript 6.0.3**
- **SCSS**: Semantic design tokens (`--surface`, `--ink`, `--accent`, `--thread-*`) per theme
- **GSAP**: Moves the SVG scenes of the game
- **@jsverse/transloco**: Runtime i18n for the text of the lessons (ES)
- **highlight.js**: Syntax highlighting for code blocks
- **Vitest**: Unit tests (<!-- METRICS:TESTS -->1029<!-- /METRICS:TESTS --> tests across the pure domain logic, the services and the themes)
- **dependency-cruiser**: Enforces the `core/ ⇏ themes/` boundary
- **Web Workers API**: Dedicated Workers, SharedWorker, Transferable Objects, SharedArrayBuffer + Atomics, OffscreenCanvas

This project uses Angular's built-in worker support (`@angular/build` / esbuild). Other bundlers read the same line, with no plugin: `new Worker(new URL('./my.worker.js', import.meta.url), { type: 'module' })` works in webpack 5, Vite and Parcel.

## Performance benchmark

Clone cost is the thesis behind example 15: sending a payload across threads
doesn't cost "crossing the thread" (that's sub-millisecond): it costs
serializing and rebuilding the object graph, and that grows with size. Measure it
yourself with the platform's own `structuredClone` (the same algorithm
`postMessage` uses underneath):

```bash
npm run bench
```

Sample run, translated and without its last two lines (the script prints in Spanish; the numbers depend on your machine and Node version):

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

- **Zoneless**: the default since Angular 21, so there is nothing to turn on. `provideZonelessChangeDetection()` in `app.config.ts` only says it out loud, and zone.js is not installed. The app relies on Signals and `computed()` for change detection.
- **Tests**: `tsconfig.spec.json` excludes `**/*.worker.ts`, so worker files are not compiled with the DOM `Window` type.
- **Build**: `@angular/build` is the standard builder and bundles the app with esbuild.

## Available Scripts

```bash
npm run dev            # Checks Node/npm, installs deps if needed and starts the server (all platforms)
npm start              # Dev server at localhost:4200 (requires a prior npm install)
npm run build          # Production build
npm test               # Gate: tests of the core package, ESLint, ng build and unit tests (Vitest)
npm run test:e2e       # Real-browser gate: the production build served under a sub-path, as on Pages (first time: npx playwright install chromium)
npm run preview:pages  # Serves the build that test:e2e leaves, as Pages does, to look at it by hand
npm run lint           # ESLint: no-console, mandatory OnPush, keyboard a11y
npm run format         # Format the code with Prettier
npm run format:check   # Check formatting without writing (CI gate)
npm run lint:boundaries # Enforce the golden rule (core/ ⇏ themes/)
npm run lint:style     # House style: no em dashes anywhere in the repo
npm run bench          # Reproducible structured-clone cost benchmark (example 15)
```

Quality gates (format, boundaries, house style, lint, tests, build and the real-browser e2e) run via [CI](.github/workflows/ci.yml) on every pull request and every push to `main`. The local git pre-commit hook, which `npm install` turns on, runs only the quick one, `lint:boundaries`: before pushing, run by hand the tests, the lint and the format of what you changed. Neither depends on your editor. ESLint enforces the invariants the repo preaches: `no-console` in the lib, `ChangeDetectionStrategy.OnPush` on every component (the app is zoneless), and keyboard a11y in templates. See [`AGENTS.md`](AGENTS.md) and [`docs/AI-PROCESS.md`](docs/AI-PROCESS.md).

## Language

The application is in **Spanish**. What is read on screen lives in:

- `public/i18n/es.json`, served via [Transloco](https://jsverse.github.io/transloco/): the text of each lesson (mission, summary, words and takeaways)
- `src/app/themes/default/`: what the game says (home, list, levels, ending, and the lines of `main` and the workers), next to the screen that says it
- `src/app/core/`: the code of the lessons, with its comments and notes (`domain/examples/snippets/`), and a few more things, such as what is said when a worker does not start (`domain/workers/worker-host.ts`) or the words of the search of example 11 (`domain/workers/search.worker.logic.ts`)
- `src/app/ui-primitives/`: the chart of example 15
- `src/index.html` and `public/mi-primer-worker.html`: the title of the page, and the file to take home

For another language, the text of the lessons needs its JSON in `public/i18n/`, its entry in `LanguageService`, and its code in `availableLangs` in `app.config.ts`. The rest is Spanish written in the code: it has to be moved to i18n first. The neutral `LanguageSwitcherComponent` is ready to re-mount once there is more than one.

## Privacy

The published demo sends one page view per screen to [GoatCounter](https://www.goatcounter.com/): the path, the page title, the referrer and the screen width. No cookies and no third-party script: it is a `sendBeacon` to the count endpoint, the only external host the CSP allows. It only runs on the GitHub Pages deploy; local, e2e and self-hosted builds send nothing. See [`page-view.logic.ts`](src/app/core/analytics/page-view.logic.ts).

## Documentation

- [Docker Guide](DOCKER.md): Run the project with Docker
- [Docker Guide (ES)](docs/DOCKER.es.md) | [Docker Guide (PT)](docs/DOCKER.pt.md)
- [Multi-theme architecture](ARQUITECTURA-multi-theme.md): The design source of truth
- [AI process](docs/AI-PROCESS.md): Gates, design-review loop, tooling
- [`@worker-patterns/core`](packages/worker-patterns-core/README.md): The worker pool, a shared counter and a typed RPC, as a package with no framework (in Spanish; not on npm yet)

### Further reading

- [Use web workers to run JavaScript off the browser's main thread](https://web.dev/articles/off-main-thread) (web.dev): Why off-main-thread architecture helps Core Web Vitals (INP, LCP) and reduces main-thread contention.
- [Comlink](https://github.com/GoogleChromeLabs/comlink): Use workers without writing `postMessage` by hand; expose an API that returns promises. This repo uses the native API to teach the fundamentals.
- [PROXX](https://github.com/GoogleChromeLabs/proxx): Case study: Minesweeper clone with game logic in a worker and rendering on the main thread; see the web.dev article for the tradeoffs (reducing risk and improving UX rather than raw speed).

## License

MIT
