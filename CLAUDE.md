# CLAUDE.md

@AGENTS.md

Cómo trabajar en este repo: fases y convenciones de código. El diseño vive en
[`ARQUITECTURA-multi-theme.md`](ARQUITECTURA-multi-theme.md); los gates, en
[`AGENTS.md`](AGENTS.md); el tooling y el loop de design-review, en
[`docs/AI-PROCESS.md`](docs/AI-PROCESS.md). Este archivo era referenciado por
`AGENTS.md`/`docs/AI-PROCESS.md` como fuente de verdad pero no existía: se
creó el 2026-07-10.

## Fases

- Cambios chicos y acotados, que se lean como diff: no reescrituras masivas.
- Un ejemplo nuevo = un commit por paso lógico, no todo junto. Los pasos están en
  el README («Adding a New Example»). El registro va en el mismo commit que lo que
  los tests piden con él (nivel, misión, historieta, código en Angular y textos):
  si no, ese commit queda en rojo, y con rebase llega así a `main`.
- Parar a mostrar al terminar un hito: gates verdes (la lista está en
  `AGENTS.md`), sin warnings nuevos.
- Tests antes que UI: la lógica pura (`*.logic.ts`) se valida con un test
  unitario sin `TestBed` antes de cablear la pantalla que la consume.
- Si tocás `core/domain/`, dejá un test que lo cubra.

## Convenciones de código

- **Commits**: Conventional Commits en inglés (`feat(scope): …`,
  `fix(scope): …`, `chore(scope): …`), igual que los PR y los comentarios del
  código; los documentos, cada uno en su idioma. Sin atribución a IA ni
  `Co-Authored-By`.
- **Angular moderno únicamente**: standalone components, signals
  (`signal`/`computed`/`effect`/`input`/`output`), `inject()`,
  `ChangeDetectionStrategy.OnPush` en todo componente (la app es zoneless).
  Nada de `NgModule` ni inyección por constructor.
- **La regla de oro** (ver `AGENTS.md`): `core/` nunca importa de `themes/`.
  La lógica de Web Workers vive en `core/domain/workers/`, nunca en un theme.
- **Nombres por dominio**: un servicio/signal se nombra por lo que significa
  para el ejemplo (`workerPoolStatus`, `threadLane`), no por su mecanismo
  interno (`state`, `data`, `handler`).
- No agregues abstracciones para un caso de uso único; no diseñes para
  requisitos hipotéticos.

## Barra de calidad

Lo que se le exige a este repo, además de lo que ya cumple por construcción
(boundaries auto-verificados, CI multi-harness, gate de tests con
auto-verificación; el falso verde de dependency-cruiser 16, el mismo principio
que motivó este archivo, está contado en `scripts/lint/boundaries.mjs`):

- **El verificador se auto-verifica** (ya aplicado en `boundaries.mjs` y
  `guard-tests.mjs`): todo gate nuevo que pueda "pasar sin revisar nada"
  necesita su propio chequeo de que corrió de verdad.
- **README con prueba real, no solo claim**: el conteo de tests que publica el
  README sale de un script (`scripts/update-metrics.mjs`), nunca de contar a mano.
  Lo corre el CI, que falla si no coincide y muestra el número que va.
- **Referencias entre docs no rotas** (drift que este mismo archivo corrige):
  si un doc apunta a otro (`AGENTS.md` → `CLAUDE.md`, `CLAUDE.md` →
  `AI-PROCESS.md`), ese archivo tiene que existir. Los links del README los
  audita lychee en CI (`.github/workflows/links.yml`); las referencias
  cruzadas entre otros docs del repo no tienen gate automático todavía:
  mientras tanto, revisarlas a mano al tocar cualquiera.
