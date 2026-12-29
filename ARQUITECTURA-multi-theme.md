# Arquitectura multi-theme · web-worker-patterns

> **Estado actual (un theme, un idioma).** El repo corre hoy con **un solo theme**, `default`
> ("papel y tinta": papel crema, monoespaciada, piezas con borde de tinta), y **un solo idioma** (`es`). El 2026-11-08 se
> sacaron `midnight` (su contracara nocturna) y `rpg` (el recorrido como juego) para concentrar el
> trabajo en una sola experiencia: una historia por niveles con main y los workers. Lo que el juego
> probó y es neutral (misiones con un camino que duele, progreso guardado) sigue en
> `core/domain/learning`. De ahí la app usa las misiones y el progreso; el vocabulario, los maestros
> y sus textos (`learning` en `es.json`) no los dibuja ninguna pantalla. Este documento describe el
> **motor** multi-theme, que sigue vigente: es data-driven (el registry es la fuente de verdad de qué
> themes existen) y soporta N themes sin tocar el dominio. Sumar un theme es su `ThemePack` en
> `theming/theme.registry.ts` y sus tokens y estilos (`_tokens.scss` y `_theme.scss`) en
> `src/styles.scss`; antes del segundo hay que arreglar las rutas (§9) y un gráfico compartido (§6).
> Sumar un idioma es su JSON en `public/i18n/`, su entrada en `LanguageService`, su código en
> `availableLangs` (`app.config.ts`) y volver a montar el selector de `ui-primitives/`; eso traduce la
> explicación de las lecciones y nada más: el resto está en español en el código. Los themes concretos
> que se nombran más abajo (`editorial`, `dev-tool`, `narrative`, `brutalist`, `midnight`, `rpg`) se
> retiraron; se conservan como referencia histórica del abanico de pieles que el motor sostiene.

Documento de diseño del **motor** que permite mantener diseños radicalmente distintos en paralelo sobre una misma base Angular 22.

El principio: no comparten layout, tipografía, interacción ni librería UI. Lo único que comparten es el **dominio**: los ejemplos, la lógica real de los Web Workers, el estado de cada demo y la traducción.

---

## 1. Principio rector

> El dominio se escribe una vez. La presentación se escribe cuatro veces.

Todo lo que es _verdad sobre Web Workers_ (el código del worker, cuándo se bloquea el main thread, qué tick emitió el timer) vive en una capa neutral, sin saber que existen los themes. Cada theme es una "piel" que consume ese estado y lo dibuja a su manera. Así es en las lecciones. En los niveles el worker también es neutral, pero lo que hizo cada hilo lo mide el motor del nivel, en el theme (`story/level/level.play.ts`, §12).

La idea de origen: como el estado vive en signals a nivel root, cambiar de theme con un worker corriendo no reinicia nada. Vale entre themes que comparten las pantallas y solo cambian los colores (así era `midnight`). Con uno que traiga su propio shell no: la pantalla se desmonta y cada demo limpia su servicio al irse.

```
┌─────────────────────────────────────────────┐
│  DOMINIO (neutral, se escribe una vez)        │
│  workers reales · un servicio por demo        │
│  registry de ejemplos · i18n · estado         │
└───────────────────┬─────────────────────────┘
                    │ contratos (interfaces)
    ┌───────────────┼───────────────┬───────────────┐
    ▼               ▼               ▼               ▼
┌────────┐     ┌────────┐     ┌──────────┐    ┌──────────┐
│editorial│    │dev-tool│     │narrative │    │brutalist │
│ shell   │    │ shell  │     │ shell    │    │ shell    │
│ prims   │    │ prims  │     │ prims    │    │ prims    │
│ Tailwind│    │ spartan│     │ Taiga UI │    │ raw scss │
│ + GSAP  │    │ + CDK  │     │ + CDK    │    │          │
└────────┘     └────────┘     └──────────┘    └──────────┘
```

---

## 2. Estructura de carpetas

> **Este árbol es el diseño original**, con cuatro themes de ejemplo. Varios nombres cambiaron al
> implementarlo: lo que hace cada worker vive en un servicio por demo
> (`core/services/*-demo.service.ts`), no en un `thread-monitor.service.ts`; los contratos
> que existen son los de `ui-contracts/` (botón, card, code-block, thread-visualizer); y los
> tokens son SCSS (`theming/styles/_tokens-contract.scss`), no un `design-tokens.ts`. El árbol
> real de hoy está en el README y, para el juego, en la §12.

```
src/app/
├── core/                          # capa neutral: cero CSS de theme
│   ├── domain/
│   │   ├── examples/
│   │   │   ├── example.model.ts        # metadata de un ejemplo
│   │   │   └── examples.registry.ts     # la metadata de todos, sin componentes de UI
│   │   └── workers/                     # .worker.ts compartidos por TODOS
│   │       ├── counter.worker.ts
│   │       ├── heavy-compute.worker.ts
│   │       └── ...
│   ├── services/
│   │   ├── thread-monitor.service.ts    # emite actividad de hilos (signals)
│   │   └── language.service.ts          # wrapper de Transloco
│   └── tokens/
│       └── design-tokens.ts             # nombres semánticos de tokens (TS)
│
├── theming/                       # el motor de themes
│   ├── theme.types.ts                   # ThemePack, ThemeId, contratos
│   ├── theme.registry.ts                # las 4 ThemePack registradas
│   ├── theme.service.ts                 # signal activo + carga lazy + CSS
│   └── theme.tokens.ts                  # InjectionToken<ThemePack>
│
├── ui-contracts/                  # interfaces que cada theme DEBE cumplir
│   ├── shell.contract.ts
│   ├── example-layout.contract.ts
│   ├── thread-visualizer.contract.ts
│   ├── code-block.contract.ts
│   ├── button.contract.ts
│   └── nav.contract.ts
│
├── themes/                        # 4 implementaciones aisladas
│   ├── editorial/
│   │   ├── editorial.theme.ts           # registro del ThemePack
│   │   ├── editorial.providers.ts       # DI propio (config Tailwind, GSAP)
│   │   ├── shell/editorial-shell.ts
│   │   ├── home/editorial-home.ts
│   │   ├── example-layout/...
│   │   ├── primitives/                  # button, card, thread-visualizer...
│   │   └── styles/
│   │       ├── _tokens.scss             # llena los tokens semánticos
│   │       └── _theme.scss              # @layer editorial { ... }
│   ├── dev-tool/      (misma forma)
│   ├── narrative/     (misma forma)
│   └── brutalist/     (misma forma)
│
├── app.ts                          # host: monta el shell activo
├── app.routes.ts                   # rutas theme-aware: /t/:theme/...
└── app.config.ts                   # providers root (servicios + theming)
```

Regla de oro: **nada dentro de `core/` puede importar nada de `themes/`**. La dependencia va en un solo sentido. Lo hace cumplir `npm run lint:boundaries` (dependency-cruiser, `.dependency-cruiser.cjs`), que tampoco deja que `core/` importe de `ui-primitives/` ni que `ui-contracts/` importe de `themes/` o de `ui-primitives/`.

---

## 3. La capa de dominio (neutral)

### 3.1 El registry de ejemplos

Un ejemplo no es un componente. Es **metadata + referencia al worker**. Cada theme decide cómo renderizarlo.

```ts
// core/domain/examples/example.model.ts
export type Category =
  'understanding' | 'communication' | 'management' | 'optimization' | 'advanced';

export interface WorkerExample {
  id: string; // '01-setinterval-counter'
  order: number; // 1..N, sin huecos
  category: Category;
  i18nKey: string; // clave de traducción del título/desc
  demo?: DemoKind; // qué demo dibuja la lección: sin esto sale vacía
  workerFactory?: () => Worker; // el worker real, si aplica; los niveles traen los suyos
  sharedWorkerFactory?: () => SharedWorker; // en lugar de workerFactory, si es un SharedWorker
  snippets: Record<string, string>; // el código por archivo, en JavaScript sin framework
}
```

```ts
// core/domain/examples/examples.registry.ts
export const EXAMPLES: WorkerExample[] = [
  {
    id: '01-setinterval-counter',
    order: 1,
    category: 'understanding',
    i18nKey: 'examples.01-setinterval-counter', // siempre examples.<id>: lo cuida un test
    demo: 'thread-block',
    workerFactory: () =>
      new Worker(new URL('../workers/counter.worker', import.meta.url), { type: 'module' }),
    snippets: {/* ... */},
  },
  // ... uno por ejemplo
];
```

### 3.2 Un servicio por demo

Cada ejemplo enseña algo distinto, así que cada demo lee de su servicio en `core/services/` (`*-demo.service.ts` y `message-exchange.service.ts`), `providedIn: 'root'` y con el estado en signals. El servicio **emite datos**, no pinta nada: el theme los lee y los dibuja.

El plan original tenía un monitor único para todos, `ThreadMonitorService`; se borró el 2026-07-17 (`5cf52a7`). Los niveles de la historia miden lo suyo en el theme (§12).

### 3.3 i18n

Transloco (`@jsverse/transloco`), hoy con un solo idioma. En `public/i18n/es.json` está el contenido de cada ejemplo (`examples`), que leen la página de la lección y las herramientas para agentes de IA (`agent-tools/`). Casi todo lo demás que se lee en pantalla (los guiones de los niveles, la portada, el final, lo que dicen los personajes) es del theme y está en su código.

### 3.4 El paquete `@worker-patterns/core`

Tres piezas son un paquete aparte y sin Angular, `packages/worker-patterns-core/`, con sus propios tests: un pool de workers, un contador en memoria compartida y un RPC tipado. Todavía no está publicado en npm. La app lo usa como un paquete más (el pool en los ejemplos 09 y 10, `isSharedMemorySupported` en el 12 y el tipo `WorkerLike`), así que `npm start`, `npm run build` y `npm test` lo compilan antes.

---

## 4. El motor de theming

### 4.1 El contrato `ThemePack`

Un theme es un objeto que dice "acá están mis componentes", y cada uno baja recién cuando se usa. Sus tokens y sus estilos no van acá: se suman en `src/styles.scss` y bajan siempre.

```ts
// theming/theme.types.ts
export type ThemeId = string; // la clave del registry: sumar un theme no toca los tipos

export interface ThemePack {
  id: ThemeId;
  label: string;

  // componentes lazy (standalone)
  shell: () => Promise<Type<unknown>>;
  home: () => Promise<Type<unknown>>;
  exampleLayout: () => Promise<Type<unknown>>;
  example?: (id: string) => Promise<unknown>; // what exampleLayout needs for that example

  // CSS de librería UI a inyectar SOLO cuando este theme está activo
  stylesheets?: string[]; // urls o paths a hojas de estilo globales
}
```

Cada theme trae también sus **primitivos**: en `default`, el botón, el bloque de código y el botón de JavaScript o Angular (`primitives/`). No van en el ThemePack: las pantallas del theme los importan por su clase. Ver §5.

### 4.2 El `ThemeService`

Responsable de dos cosas: cuál es el theme activo (una signal que arranca con lo guardado en `localStorage`) e inyectar/quitar el CSS global de su librería UI sin que se pisen entre themes. El shell lo carga `App` (§4.3).

Está en `theming/theme.service.ts`. `setTheme(id)` ignora un id que no está en el registry, inyecta las hojas de estilo de ese theme y saca las de los demás, cambia la signal, pone `data-theme` en `<html>` y guarda la elección.

El `data-theme="brutalist"` en `<html>` activa el bloque de tokens correspondiente (ver §6).

### 4.3 El host que monta el shell

`App` (`app.ts`) espera a que baje el shell del theme activo y lo monta con `ngComponentOutlet`. Lo hace adentro de `PendingTasks`, para que Angular no se crea estable antes de tiempo, y antes de montarlo mira que ese theme siga siendo el activo: si no, un shell que tarda pisaría al que vino después.

---

## 5. Primitivos: un contrato, cuatro caras

> **Hoy esto no se usa.** Con un solo theme, las pantallas importan sus primitivos por su clase y
> ninguna dibuja un `ThreadVisualizer`: la última demo que lo montaba se fue el 2026-12-25 (`e1fd2d2`).
> Quedaron sin uso el contrato, el token y `DefaultThreadVisualizer`; los tokens `BUTTON` y
> `CODE_BLOCK` no existen. Si dos themes vuelven a compartir una pantalla, la forma es esta.

El `ThreadVisualizer` es estructuralmente distinto en cada theme (un póster con barras diagonales, una grilla de celdas duras). No alcanza con CSS. Solución: **contrato + DI por theme**.

```ts
// ui-contracts/thread-visualizer.contract.ts
export abstract class ThreadVisualizerContract {
  abstract lanes: InputSignal<ThreadLane[]>;
  abstract elapsedMs: InputSignal<number>;
}

export const THREAD_VISUALIZER = new InjectionToken<Type<ThreadVisualizerContract>>(
  'thread-visualizer',
);
```

Cada theme provee su implementación:

```ts
// themes/brutalist/brutalist.providers.ts
export const BRUTALIST_PROVIDERS: Provider[] = [
  { provide: THREAD_VISUALIZER, useValue: BrutalistThreadVisualizer },
  { provide: BUTTON, useValue: BrutalistButton },
  { provide: CODE_BLOCK, useValue: BrutalistCodeBlock },
];
```

Un componente de layout que quiere mostrar el visualizador lo resuelve por token y lo monta con `ngComponentOutlet`, pasándole los inputs neutrales del servicio. Resultado: **el dato es uno, el render son cuatro**, y agregar un theme nuevo es agregar una implementación más del contrato.

---

## 6. Tokens semánticos: el puente entre dominio y theme

Los primitivos compartidos (los que sí son iguales en estructura) y los visualizadores leen **tokens semánticos**, nunca colores literales. Cada theme rellena los mismos nombres con sus valores. Excepción de hoy: `ui-primitives/clone-cost-chart` usa nombres propios de `default` (`--pp-*` y `--fs-label`); antes de sumar otro theme hay que pasarlos al contrato.

```scss
// theming/styles/_tokens-contract.scss: los mismos nombres en todos los themes, con un gris por defecto
:root {
  --surface:        ;
  --surface-raised: ;
  --ink:            ;
  --ink-muted:      ;
  --accent:         ;
  --accent-ink:     ;
  --worker:         ;
  --thread-main:    ;
  --thread-worker:  ;
  --thread-blocked: ;
  --thread-idle:    ;
  --border:         ;
  --border-width:   ;
  --radius:         ;
  --font-display:   ;
  --font-body:      ;
  --font-mono: ;
}
```

```scss
// themes/brutalist/styles/_tokens.scss
[data-theme='brutalist'] {
  --surface: #dcff1a;
  --surface-raised: #fff;
  --ink: #000;
  --ink-muted: #333;
  --accent: #ff3b3b;
  --thread-main: #000;
  --thread-worker: #000;
  --thread-blocked: #ff3b3b;
  --thread-idle: rgba(0, 0, 0, 0.15);
  --border: #000;
  --border-width: 3px;
  --radius: 0;
  --font-display: 'Space Grotesk', sans-serif;
  --font-mono: 'Space Mono', monospace;
}
```

```scss
// themes/editorial/styles/_tokens.scss
[data-theme='editorial'] {
  --surface: #f2efe6;
  --surface-raised: #fff;
  --ink: #15130d;
  --ink-muted: #3d3a30;
  --accent: #e63924;
  --thread-main: #4f6ef7;
  --thread-worker: #34c992;
  --thread-blocked: #e63924;
  --thread-idle: rgba(0, 0, 0, 0.08);
  --border: rgba(0, 0, 0, 0.1);
  --border-width: 0.5px;
  --radius: 12px;
  --font-display: 'Archivo', sans-serif;
  --font-body: 'Archivo', sans-serif;
}
```

Esto es lo que evita reescribir cuatro veces lo que sí se puede compartir.

---

## 7. Aislar 4 librerías UI sin que se pisen

Este es el punto delicado. Cuatro mecanismos:

**a) Cascade layers.** Hoy no se usan: el reset de `src/styles.scss` va sin capa y le gana a cualquier regla que esté en una, así que los estilos de `default` también van sin capa. Si un theme nuevo las necesita, primero hay que meter el reset en una.

**b) CSS global lazy.** El CSS pesado de una librería (Material, PrimeNG, Taiga) se inyecta como `<link>` solo cuando ese theme se activa, y se remueve al salir (lo hace el `ThemeService`, §4.2). Así nunca hay dos full theme stylesheets vivos a la vez. Hoy ningún theme declara `stylesheets`: queda para cuando uno traiga su librería.

**c) Scoping bajo `[data-theme]`.** Cuando la librería trae CSS global inevitable, se la namespacea bajo el atributo del theme (con la API de theming de la librería, o `@scope`, o prefijado en build). El theme activo es el único cuyo `[data-theme]` matchea `<html>`.

**d) Encapsulación de componentes.** Los componentes usan `ViewEncapsulation.Emulated` (default), menos las pantallas que dibujan su SVG por código: la portada, el intro, los niveles y la lección van con `None`. Sus estilos son globales y se separan por el prefijo de la clase (`.hm`, `.in`, `.lv`, `.e-` y los demás), que no se puede repetir.

---

## 8. Stack sugerido por theme

Compartido por todos: Angular 22 (signals, zoneless, standalone), Transloco (i18n), highlight.js (código), fuentes servidas desde el sitio (hoy, `@fontsource-variable/jetbrains-mono`), Vitest. Los cuatro de la tabla se retiraron; `default` usa SCSS puro, GSAP y JetBrains Mono.

| Theme       | Librería UI                                | Animación / extra                                                  | Fuentes                    |
| ----------- | ------------------------------------------ | ------------------------------------------------------------------ | -------------------------- |
| `editorial` | Tailwind CSS (utilitario) + `@angular/cdk` | GSAP (composición poster, scroll)                                  | Archivo                    |
| `dev-tool`  | spartan-ng (shadcn-style) + `@angular/cdk` | CDK Overlay para command palette (⌘K); Monaco opcional             | JetBrains Mono             |
| `narrative` | Taiga UI **o** PrimeNG                     | IntersectionObserver para scrollytelling; `@angular/cdk/scrolling` | Fraunces + Inter           |
| `brutalist` | sin librería (SCSS puro)                   | CSS keyframes nativo                                               | Space Grotesk + Space Mono |

La tabla es deliberadamente heterogénea para probar que la arquitectura aguanta librerías distintas. Si querés bajar complejidad, podés unificar dev-tool y narrative bajo una sola librería; la arquitectura no cambia.

La lista de dependencias está en `package.json`. Las específicas de un theme se importan **solo** dentro de `themes/<id>/` (menos la tipografía de `default`, que se importa en `src/styles.scss`), así el tree-shaking las deja fuera de los chunks de los otros themes.

---

## 9. Rutas theme-aware

El theme vive en la URL: deep-linkear a un diseño concreto y refrescar mantiene la elección.

```ts
// app.routes.ts
export const routes: Routes = [
  // la raíz va al theme guardado; sin uno, a 'default' o, si no está, al primero del registry
  { path: '', pathMatch: 'full', canActivate: [rootThemeRedirect], children: [] },
  {
    path: 't/:theme',
    canActivate: [themeGuard], // valida y setea el ThemeService
    children: [
      { path: '', loadComponent: homeFromActiveTheme },
      { path: 'example/:id', loadComponent: layoutFromActiveTheme },
      { path: 'prueba/:id', redirectTo: 'example/:id' }, // la dirección de cuando dos niveles estaban a prueba
    ],
  },
  { path: '**', redirectTo: '' }, // un link viejo vuelve a entrar por la raíz
];
```

`/t/default/example/01-setinterval-counter` abre el ejemplo 1; una dirección sin `/t/` termina en la portada. Hoy no hay selector de theme: se borró el 2026-11-08, al quedar uno solo (`74836b4`).

Ojo con dos themes de pantallas distintas: el router carga la portada y las lecciones una sola vez por visita, así que al cambiar de theme sin recargar entra el shell nuevo con las pantallas del anterior. Antes de sumar un segundo theme hay que resolverlo en `app.routes.ts` (que cada ruta monte la pantalla de `ThemeService.active()` con `ngComponentOutlet`, como hace `App` con el shell), con su test.

---

## 10. El plan original (hecho el 2026-06-13)

Queda como historia: el código cita sus pasos por número (§10.8 en `theme.guard.ts`, §10.9 en `live-theme-switch.spec.ts`). Los cuatro themes, el `ThreadMonitorService` y el selector se retiraron después.

1. **Andamiaje.** Angular 22 zoneless, Transloco, estructura de carpetas, lint de boundaries (`core` no importa `themes`).
2. **Dominio primero.** Migrar los 10 workers reales + `examples.registry` + `ThreadMonitorService`. Sin UI todavía: testear con Vitest que un worker emite ticks y el monitor los registra.
3. **Contrato de tokens.** Definir los nombres semánticos y un theme "skeleton" gris que los rellene, para validar el puente.
4. **Motor de theming.** `ThemePack`, `ThemeService` (con inyección/purga de CSS), host con `ngComponentOutlet`, guard de ruta.
5. **Theme 1 completo (brutalist).** Es el más simple (sin librería) → valida el pipeline punta a punta: shell, home, example-layout, los 4 primitivos, su `ThreadVisualizer`.
6. **Theme 2 con librería (dev-tool + spartan/CDK).** Primer test real de aislamiento de CSS y command palette.
7. **Themes 3 y 4.** Una vez que dos themes conviven limpios, los otros dos son repetición del patrón.
8. **Selector de theme** en el chrome + persistencia (URL + `localStorage`).
9. **Pulido de switching en vivo:** confirmar que cambiar de theme con un worker corriendo no reinicia el estado.

---

## 11. Riesgos y cómo mitigarlos

- **CSS de librerías que se filtra entre themes** → lazy `<link>` + scoping bajo `[data-theme]` (§7). Si una librería es muy invasiva, aislarla detrás de su propio Custom Element / iframe es el último recurso.
- **Peso del bundle** → cada theme es un chunk lazy; sus dependencias no entran en los demás. El presupuesto de `angular.json` vigila la carga inicial: avisa y, si crece más, el build falla.
- **Duplicar lógica sin querer** → si te encontrás copiando algo de un theme a otro que no es CSS, probablemente pertenece a `core/` o a un primitivo compartido por tokens.
- **FOUC al cambiar theme** → `App` aplica `data-theme` antes de montar el shell. La fuente no se precarga: viene del CSS global (`src/styles.scss`).
- **Escala a futuro (4→N themes o builds separados)** → migrar a Nx con `libs/core` compartido y `apps/<theme>`. La frontera dominio/presentación que ya tenés hace que ese salto sea mecánico.

---

## 12. La historia (el juego)

El theme `default` presenta los ejemplos como un curso que se juega, por niveles. Es
**presentación**: vive en `themes/default/` (el juego en `story/`, las lecciones en `example-layout/`
y el marco en `shell/`) y consume el dominio neutral: los workers reales, el progreso de
`core/domain/learning` y, en las lecciones, `ExampleLayoutController`. Adentro repite, en chico,
la misma regla del repo: **la regla se escribe como lógica pura y la pantalla solo la dibuja**.

Cómo se ve ("papel y tinta"): la pantalla es para lo que se juega, y la lista de todo lo que hay
(`story-list`) vive en un cajón que se abre encima (en angosto, también al pie de la portada). Desde 1080 px de ancho todas las pantallas, menos las dos que vienen después del último nivel, tienen la misma
barra (`.pp-bar`): el botón de la lista, el título (o el nombre del sitio, donde no hay) y, a la derecha,
lo que está a mano; más angosto, el botón va en una barra propia, arriba. La lista tiene cuatro grupos,
sin candados: los niveles, las cuatro lecciones que alcanzan para usar un worker, las que van más lejos
y las de consulta. De cada cosa dice en qué está, de una sola manera: hecha, a medias o «te toca
esta». Lo que falta dice cuánto dura (la que toca, «Jugar») y un nivel jugado, sus estrellas.

Los cuatro niveles con guion son una charla en una escena, en tres partes (`level.beats.ts`). Sigue sola
hasta que te toca: ahí el nivel te espera sin límite, y nadie aprieta por vos. Si hay una sola cosa para
hacer, una mano muestra el gesto sobre la cosa misma (`story.hand.ts`); si hay que elegir no está, porque
estaría contestando. Mientras tanto main sigue vivo: mira lo que falta, silba, revolea la corona
(`scene/scene.idle.ts`). Y si pasa un buen rato sin que hagas nada te llama, golpeando el vidrio de la
pantalla, y bastante después te dice que no hay apuro (`story.nudge.ts`): dos veces como mucho. Si hay que
elegir te deja pensar, y recién después te dice que lo pienses con calma.

Primero te pasa: a main le cuelga una caja (un trabajo pesado de verdad), quien juega la suelta y la página
se traba. Se hiela solo «tu página», la ventana de al lado: main queda a color, ocupado, y como no puede
hablar el que avisa es un cartel. Después se ve una salida, según el nivel: un worker hace la misma caja
y main contesta al toque («Main y su malabar», «Lo que no se congela»), un reloj que ya iba en otro hilo
(«Tic, tac») o la misma caja cortada en pedazos («La fila de main», donde cada toque dice cuánto
esperó). Y al final viene otra cosa y hay que elegir quién la hace: no siempre es el worker. Debajo,
dos barras con lo que hizo cada hilo, medido. Las tres estrellas van junto al título. Al ganar no se abre
nada solo: la escena festeja del tamaño en que se jugó, los botones para seguir ya están en su lugar, y main
dice dónde está el código, que espera entero y quieto en su botón. Lo que queda del nivel cae en un sello,
en dos mitades cortas (`seal`, en cada guion), y la foto que se arregló se ve más grande; quien vuelve los
encuentra ahí. Los colores nombran cosas: durazno es main, violeta el worker, verde seguir y
rojo lo que salió mal. Las piezas (tarjeta, botón, barra, globo, hielo, aviso, casilla) son clases
globales `pp-*` de `themes/default/styles/_theme.scss`; los dibujos son relleno plano con borde de
tinta, sin degradados.

En «Lo que no se congela» sale un tercer personaje, el compositor (verde agua), que mueve lo que ya
está pintado: con CSS, lo que cambia `transform` u `opacity`. No está en la escena sino encima, hecho con HTML (`level-compositor.component.ts`): su manivela
tiene que girar con main trabado.

El botón «?» les cuelga un cartel de dos o tres palabras a las cosas que se ven, y main cuenta la que
se toca. Está en la portada, en «Conocé a main» y en los niveles (`story.signs.ts`).

Las estrellas se ganan resolviendo, no mirando: la última pregunta del nivel, a la primera, y la difícil
(`story.stars.ts`). Al preguntar, del globo cuelga una etiqueta con lo que vale la respuesta
(`LevelPlay.stakes`); lo que no la tiene (soltar la caja, los cortes, la apuesta) no vale ninguna. Errar
no cierra nada: se ve qué pasa, se vuelve a preguntar y se sigue igual, y main guarda la estrella para
**la revancha** (`rematch`), otra caja a un toque. Lo que falta está escrito al lado del hueco, en el
título, y es lo que ofrece el botón de al lado de «Seguir».

**La difícil** (`hard`, en cada guion) es otra vuelta, más corta: la misma idea donde hay que pensarla.
Se elige una sola vez, y da la estrella si no había nada mejor, por lo que se eligió y no por el reloj.
Ya ganada, se vuelve a jugar con «Otra vez…» y se compara con la vez pasada (`level.marks.ts`). Para
rever la primera vuelta con todo ganado: pausa y «Empezar de nuevo».

La portada (`story-home`) le habla a cualquiera: pregunta si viste trabarse una página y dice que es por
main, que está al lado y contesta. Ni ella, ni «Un minuto», ni el primer minuto de «Conocé a main» nombran
algo que haya que saber de antes sin explicarlo ahí mismo (lo cuidan `story.home.spec.ts`,
`minute.words.spec.ts` e `intro.script.spec.ts`).
También se juega: main hace malabares debajo de una caja que cuelga de una soga con un cartel, «no tirar».
Quien tira traba la página de verdad: poco más de un segundo la primera vez, y hasta dos y medio si después
la tiene agarrada. Nada más la traba. La página, main y la soga son un solo grupo, en el medio
(`homeSpot`): lo que sobra en un monitor muy ancho es aire, y en una ventana baja la página y lo que él
dice se dibujan más chicos, sin cortarse (`--fit`). El botón lleva a lo último que se abrió, si
quedó a medias; si no, a lo que falta. Debajo hay una puerta chica para quien ya sabe (`small-door`): «Ya sé
qué es un worker» va derecho a «Seis cajas», donde main lo pone a prueba.

Se entra por «Un minuto» (`trial/minute.*`): quien juega hace a mano lo que main hace todo el día. Lo que
un visitante toca en la página le cae en la mesa como una tarjeta, las hace de a una y la página cambia
recién cuando termina cada una. Con una foto pesada en las manos la fila crece y la página no contesta, y
una mano violeta se lleva la que sigue. Al final aparece main, y ahora la foto la tiene él: ahí la traba es de
verdad. No lo apura ningún reloj, y se juega entero con el teclado. De ahí se sigue a
«Main y su malabar».

«Conocé a main» (`story-intro`) cuenta lo mismo más despacio. Está en la lista para quien lo busque, y
«Seguir» no lleva nunca ahí (`aside`, en `story.levels.ts`). No tiene código ni estrellas: es una charla de cinco
pasos. Cada respuesta se da con su botón o en la escena misma, donde la muestra la mano, y main la espera
todo lo que haga falta. Si se corta, vuelve al paso donde quedó. «Tu página» muestra solo
lo que main ya hizo: lo demás está en su bandeja, una tarjeta por toque. La traba de esta charla es
actuada, y un cartel lo dice.

El último es «Seis cajas» (`trial/six.*`): seis trabajos de la misma página, uno por vez, y hay que llevar
cada uno a quien corresponda: main, el worker, la tijera o la basura. Lo que pasa después es de verdad y está
medido. Cada vuelta trae otra página, y la mejor queda guardada para compararla con la próxima. Es el final del
juego: la página despega, main cuenta cuántas veces lo tocaron y lo trabaron en toda la partida, y se puede
dar otra vuelta. No hace falta tener las doce estrellas. A quien llegó directo, por la puerta chica, el otro
botón lo lleva a los niveles que no jugó.

Para quien quiere más hay dos pantallas (`story-finale`), que también están en la lista. En «Una cosa más…»
main se traba de verdad copiando miles de cositas para el worker (se mide en el aparato, con tope de tiempo y de
memoria). En «Armalo vos» (`story-build`) hay cinco tiras desordenadas, que se ponen en el orden en que pasan;
al terminar se puede llevar el archivo, `public/mi-primer-worker.html`, con un worker que anda al abrirlo con
doble clic. Ese código está en un solo lugar, `core/domain/workers/first-worker.ts`: es
el que se muestra, el que corre y el del archivo, y `first-worker.spec.ts` falla si dejan de ser el mismo.

Los que no tienen escena son **lecciones** (`example-layout/`): se prueban en cualquier orden, sin
estrellas ni candado. Empiezan por lo que se toca: la demo, con main sentado en el borde, una frase suya
y una misión de unas cinco palabras que se marca sola al hacerla; ahí aparece «Seguir». La explicación y
el código esperan en dos botones, y las palabras nuevas (`terms` en `es.json`), abajo, para tocar. Cada
demo es un componente de `example-layout/demos/` que le cuenta a `LessonStage` cómo va (qué se dice, en
qué anda cada worker, si main está ocupado, si la misión está hecha); con eso la página dibuja el resto.
Las frases son funciones puras (`lesson-lines.ts`) y un test cuida que ninguna pase de doce palabras.

El código se ve en JavaScript o en Angular, en niveles y lecciones, con un botón que recuerda lo
elegido (`CodeFlavorService`). La regla es pura (`core/domain/examples/code-flavor.ts`): cada
archivo dice cómo queda en Angular o que es `'same'`. En las lecciones esa versión vive aparte del
registry (`angular-code.ts`) para no pesar en la carga inicial. Antes del código entero, en JavaScript,
cada lección muestra lo que acaba de pasar en tres o cuatro dibujos quietos, cada uno con su línea
(`lesson-comics.ts`): al tocarla, se marca en el archivo. Un test cuida que esas líneas existan.

```
themes/default/story/
├── story.levels.ts          # qué hay para jugar, en qué orden y en qué grupo, y cuánto dura
├── story.next-step.ts       # adónde lleva «Seguir» desde cada pantalla
├── story.stars.ts           # las tres estrellas, las mismas en todos los niveles
├── story.save.ts            # el guardado propio del juego (lee sin confiar, nunca tira)
├── story.tally.ts           # los toques y las trabas de verdad de toda la partida
├── story.home.ts            # la portada: cómo saluda main, la soga y el encuadre
├── story.finale.ts          # lo que dice main al terminar, con los números de quien jugó
├── story.build.ts           # «Armá tu primer worker»: las cinco tiras y su orden
├── story.signs.ts           # los carteles del «?»: qué cuenta main de cada cosa y dónde entra cada uno
├── story.hand.ts            # la mano que muestra el gesto cuando te toca: sobre qué, y qué hace
├── story.nudge.ts           # lo que dice main si tardás, y cuándo; nunca aprieta por vos
├── story.taps.ts            # tus toques, lo que esperó cada uno y las dos barras de hilos
├── story.pace.ts            # el ritmo de la charla, con una pausa que le para el reloj
├── story.music.logic.ts     # la música como partitura
│      └─ todo lo de arriba: sin Angular ni DOM, con su `*.spec.ts` sin TestBed
├── story.pictures.ts        # el dibujito de cada nivel y lección en la lista
├── story.audio.ts           # toca la partitura con Web Audio, y los efectos
├── story.wait.ts            # lo que se juega espera mientras nadie lo ve
├── photo/                   # la foto que trae la caja: como vino y como queda
├── intro/                   # «Conocé a main»
│   ├── intro.script.ts      # qué se dice y qué pasa; se lee como una obra
│   ├── intro.steps.ts       # el nombre de cada paso y por cuál se sigue
│   ├── intro.desk.ts        # la bandeja: qué espera, qué está haciendo y qué muestra la página
│   ├── intro.play.ts        # el motor: espera, repite, pausa y retoma
│   ├── intro.props.ts       # lo que se agrega al dibujo: el ovillo, la hoja, las tarjetas, el sello
│   └── intro-page.component.ts # «tu página»: el corazón y el campo
├── level/                   # un nivel con guion
│   ├── level.play.ts        # el motor: la charla, las rondas y el trabajo de verdad
│   ├── level.beats.ts       # lo que tienen en común: te pasa, se arregla, elegís, la revancha y la difícil
│   ├── level.<nivel>.ts     # el guion de cada uno; se lee como una obra
│   ├── level.words.ts       # las palabras que se explican al tocarlas
│   ├── level.code.ts        # el código de cada nivel, contado por quien lo hace
│   ├── level.slices.ts      # la caja en pedazos: qué corte alcanza
│   ├── level.marks.ts       # cómo salió, al lado de la vez pasada
│   └── level-*.component.ts # «tu página», las barras, el código, el compositor, el sello, los papelitos: solo dibujan
├── story-progress.service.ts# signals + localStorage sobre todo eso; arma la lista
├── story-tally.service.ts   # cuenta los toques y las trabas mientras se juega
├── trial/                   # el primer nivel y el último: estuvieron a prueba, y de ahí el nombre
│   ├── six.deal.ts          # «Seis cajas»: qué cajas vienen y qué pasa con cada una en cada lugar
│   ├── six.play.ts          # el motor: una vuelta entera, sin dibujar ni medir
│   ├── six.works.ts         # quién hace el trabajo de verdad: main, main en pedazos o un worker
│   ├── six.stage.ts         # las dos piezas (una escena cada una) y lo que va de una a la otra
│   ├── minute.desk.ts       # «Un minuto»: las tarjetas de la mesa y qué muestra la página con cada una
│   ├── minute.play.ts       # el motor: qué viene después, sin dibujar ni medir
│   ├── minute.works.ts      # quién arregla las fotos de verdad: un worker, y al final main
│   └── minute.stage.ts      # las manos, las tarjetas que van y vienen, y el cuarto de main
├── scene/                   # el motor de la escena (SVG + GSAP + resortes): solo actúa
└── story-*.component.ts     # portada, lista, intro, nivel, final: solo dibujan
```

Cómo se reparten las responsabilidades en un nivel:

| Pieza                       | Sabe                                                                                    | No sabe                                                     |
| --------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `scene/scene.ts`            | actuar: caer, abrazar la caja, atajar, festejar; avisa lo que pasa (`onCue`, `onTouch`) | qué nivel es, qué se calcula, si se ganó                    |
| `level/level.<nivel>.ts`    | qué se dice y en qué orden, y qué respuesta es la buena                                 | cómo se mide, cómo se dibuja ni dónde se guarda             |
| `level/level.play.ts`       | correr el trabajo de verdad, medirlo y llevar la cuenta de los toques                   | qué dice cada nivel, cómo se dibuja                         |
| `story-stage.component.ts`  | cablear guion ↔ escena ↔ «tu página» ↔ barras ↔ código ↔ progreso                       | reglas (las pide a la lógica pura)                          |
| `story-progress.service.ts` | guardar y exponer como signals, también lo que se juega en otra pestaña                 | las reglas (son de `story.stars.ts` y `story.next-step.ts`) |

Reglas del juego que son tests, no prosa:

- Nada está bloqueado. «Seguir» va siempre a algo que falta. Desde la portada, primero a lo último que se
  abrió, si quedó a medias. Desde un nivel: los niveles que faltan, menos el que está fuera del camino, después las
  estrellas sueltas y recién ahí las lecciones. Desde una lección, otra lección, y primero las cuatro que
  alcanzan (`story.next-step.spec.ts`). A quien ya conocía a main no se lo manda a «Un minuto», que llegó
  después (`story-progress.service.spec.ts`).
- Algo queda hecho por hacerlo, no por abrirlo: abrirlo lo deja a medias
  (`story-progress.service.spec.ts`).
- Todos los niveles con guion dan las mismas tres estrellas: acertaste la última pregunta, la acertaste a
  la primera (ahí o en la revancha) y ganaste la difícil. Ninguna se gana por mirar ni premia ser rápido:
  sin tocar a main se juntan igual. Se guardan por su nombre, y quien tenía estrellas de antes de esta
  regla conserva la misma cantidad (`story.stars.spec.ts`).
- Una pregunta no se contesta sin querer: con más de una respuesta, los botones toman el toque recién
  cuando se la pudo leer, y con el teclado el foco va al grupo y no a la primera (`level.play.spec.ts`).
- Errar queda guardado: irse y volver no hace que la respuesta siguiente sea la primera
  (`level.scripts.spec.ts`).
- Los cuatro guiones se juegan enteros en un test (`level.scripts.spec.ts`): esperan a quien juega para
  soltar la caja, para llamar al worker y para elegir, ningún globo pasa de doce palabras y equivocarse no
  cierra nada. Lo que te toca no lo hace nadie más, tardes lo que tardes (`level.play.spec.ts`,
  `intro.script.spec.ts` y `six.play.spec.ts`).
- El guardado se lee sin confiar: uno roto, viejo o editado a mano arranca de cero y lo que no se
  reconoce se descarta (`story.save.spec.ts`), igual que el progreso neutral.

Sumar un nivel con escena es su entrada en `LEVELS`, con su nombre en `SceneId` (`story.levels.ts`).
Con eso, TypeScript reclama lo demás: su guion, con su revancha y su difícil, en `level/` y en `LEVEL_SCRIPTS`; su
código en `LEVEL_CODE` (`level.code.ts`); sus metas en `GOALS` (`story.stars.ts`); su marca en `MARKS`
(`level.marks.ts`), y sus carteles en `LEVEL_THINGS` (`story.signs.ts`). Lo que no reclama nadie: su dibujo
en `story.pictures.ts`, y qué lo da por hecho; sin eso queda «a medias» aunque tenga las tres estrellas.
Si es propio, como el prólogo, es su entrada en `OWN` (`story-progress.service.ts`); si es un ejemplo del
registry, que uno de los caminos de sus metas se llame como su camino `pattern` de
`core/domain/learning/missions.ts`. La lista y las estrellas lo toman solos, y los tests de niveles,
guiones, marcas y estrellas piden su caso.

Un nivel que se juega de otra manera tiene su propia pantalla: su nombre en `SceneId`, afuera de
`ScriptedScene`, y su línea en `SCREENS` (`story.screens.ts`). No da estrellas, así que alguien tiene que
darlo por hecho: su entrada en `OWN` y la pantalla que la completa. Si al abrirse necesita algo que a main
le lleva un rato (las fotos de «Un minuto»), lo hace antes, de a poco, en su `prepare`.
