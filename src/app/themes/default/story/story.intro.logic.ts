/**
 * El nivel de entrada, "Conocé a main": qué es el hilo principal y de qué se
 * encarga, en pasos cortos (un paso, una idea). No hay nada que superar: se
 * mira, se toca y se sigue. Lógica pura (se testea sin TestBed); el dibujo y
 * las animaciones viven en `story-intro.component`.
 *
 * El corazón es una fila de tareas de juguete: lo que llega espera en la fila,
 * main toma la primera, la termina y toma la siguiente (el event loop). Los
 * tiempos están estirados para que se vea; en el navegador un clic tarda menos
 * de un milisegundo. Mientras main hace una tarea larga no toma otra y tampoco
 * pinta: la pantalla queda quieta y los clics se juntan en la fila.
 */

/** Qué puede llegar a la fila de main. */
export type IntroTaskKind = 'click' | 'key' | 'timer' | 'message' | 'long';

export interface IntroTask {
  id: number;
  kind: IntroTaskKind;
  /** Lo que dice la tarjeta en la fila. */
  label: string;
  /** Cuánto tarda main en hacerla, en ms (estirado para que se vea). */
  ms: number;
}

export interface MainLoop {
  /** Lo que espera, en orden de llegada: la primera es la próxima. */
  queue: readonly IntroTask[];
  /** Lo que main está haciendo ahora y cuánto le falta. */
  current: { task: IntroTask; left: number } | null;
  /** Cuántas tareas terminó. */
  done: number;
  nextId: number;
}

/** Cuánto tarda cada tipo de tarea en la fila de juguete. */
export const TASK_MS: Record<IntroTaskKind, number> = {
  click: 420,
  key: 300,
  timer: 560,
  message: 560,
  long: 3200,
};

const LABELS: Record<IntroTaskKind, string> = {
  click: 'clic',
  key: 'tecla',
  timer: 'timer',
  message: 'mensaje',
  long: 'tarea larga',
};

/** Más que esto no entra en la fila dibujada: lo que sobra se cuenta aparte. */
export const QUEUE_SHOWN = 5;

export function emptyLoop(): MainLoop {
  return { queue: [], current: null, done: 0, nextId: 1 };
}

/** Algo llega a la fila de main. */
export function arrive(loop: MainLoop, kind: IntroTaskKind, label = LABELS[kind]): MainLoop {
  const task: IntroTask = { id: loop.nextId, kind, label, ms: TASK_MS[kind] };
  return { ...loop, queue: [...loop.queue, task], nextId: loop.nextId + 1 };
}

export interface LoopStep {
  loop: MainLoop;
  /** Lo que main tomó de la fila en este paso. */
  started: IntroTask[];
  /** Lo que main terminó en este paso. */
  finished: IntroTask[];
}

/**
 * Avanza el reloj `dtMs`. Main termina lo que tiene entre manos y, si le sobra
 * tiempo, toma la próxima de la fila: de a una, nunca dos a la vez. Un paso
 * enorme (la pestaña estuvo dormida) puede vaciar varias.
 */
export function advance(loop: MainLoop, dtMs: number): LoopStep {
  let { queue, current, done } = loop;
  const started: IntroTask[] = [];
  const finished: IntroTask[] = [];
  let budget = Math.max(0, dtMs);
  for (;;) {
    if (!current) {
      if (!queue.length) break;
      current = { task: queue[0], left: queue[0].ms };
      queue = queue.slice(1);
      started.push(current.task);
    }
    if (current.left > budget) {
      current = { ...current, left: current.left - budget };
      break;
    }
    budget -= current.left;
    finished.push(current.task);
    done++;
    current = null;
  }
  return { loop: { ...loop, queue, current, done }, started, finished };
}

/** Main está trabado con algo largo: no atiende la fila ni pinta. */
export function isFrozen(loop: MainLoop): boolean {
  return loop.current?.task.kind === 'long';
}

/** Cuánto lleva de lo que está haciendo, de 0 a 1. */
export function progressOf(loop: MainLoop): number {
  const c = loop.current;
  return c ? 1 - c.left / c.task.ms : 0;
}

/** Lo que espera y no entra en la fila dibujada. */
export function hiddenInQueue(loop: MainLoop, shown = QUEUE_SHOWN): number {
  return Math.max(0, loop.queue.length - shown);
}

/**
 * Pintar, en tres pasos: el estilo (qué color y tamaño le toca a cada cosa),
 * el layout (dónde va y cuánto ocupa) y el paint (llenar los píxeles).
 */
export type PaintPhase = 'style' | 'layout' | 'paint';
export const PAINT_PHASES: readonly PaintPhase[] = ['style', 'layout', 'paint'];
/** Cuánto se muestra cada paso de pintar (estirado para que se vea). */
export const PHASE_MS = 1200;

/**
 * En qué paso de pintar va, `elapsedMs` después de que algo cambió. Null antes
 * de empezar y después de terminar (la pantalla ya muestra lo nuevo).
 */
export function paintPhaseAt(elapsedMs: number, phaseMs = PHASE_MS): PaintPhase | null {
  if (elapsedMs < 0) return null;
  return PAINT_PHASES[Math.floor(elapsedMs / phaseMs)] ?? null;
}

/**
 * La línea de main: qué hizo main y cuánto tardó cada cosa, como el carril
 * "Main" del panel de rendimiento de las DevTools. Cada cosa es un tramo con
 * su comienzo y su fin (null mientras corre), en ms de `performance.now()`.
 */
export type TraceKind = 'hello' | 'code' | IntroTaskKind | PaintPhase;

export interface TraceSpan {
  id: number;
  kind: TraceKind;
  label: string;
  start: number;
  end: number | null;
}

export interface MainTrace {
  spans: readonly TraceSpan[];
  nextId: number;
}

/** Cuánto tiempo entra a lo ancho de la línea. */
export const TRACE_SPAN_MS = 6000;
/** Dónde está "ahora", en fracción del ancho: a la izquierda, lo que ya pasó. */
export const TRACE_NOW_AT = 0.8;

export const emptyTrace = (): MainTrace => ({ spans: [], nextId: 1 });

/**
 * Main empieza algo. Main hace de a una cosa: si había otra corriendo, termina
 * ahí (en la línea nunca se pisan dos tramos).
 */
export function traceStart(
  trace: MainTrace,
  kind: TraceKind,
  label: string,
  at: number,
): { trace: MainTrace; id: number } {
  const id = trace.nextId;
  const spans = closeOpen(trace.spans, at);
  return {
    trace: { spans: [...spans, { id, kind, label, start: at, end: null }], nextId: id + 1 },
    id,
  };
}

/** Main termina eso (si ya había terminado, no cambia nada). */
export function traceEnd(trace: MainTrace, id: number, at: number): MainTrace {
  const spans = trace.spans.map((s) =>
    s.id === id && s.end === null ? { ...s, end: Math.max(at, s.start) } : s,
  );
  return { ...trace, spans };
}

/** Corta lo que esté corriendo (por ejemplo, al cambiar de paso). */
export function traceStop(trace: MainTrace, at: number): MainTrace {
  const spans = closeOpen(trace.spans, at);
  return spans === trace.spans ? trace : { ...trace, spans };
}

function closeOpen(spans: readonly TraceSpan[], at: number): readonly TraceSpan[] {
  if (!spans.some((s) => s.end === null)) return spans;
  return spans.map((s) => (s.end === null ? { ...s, end: Math.max(at, s.start) } : s));
}

/** Saca lo que ya salió de la línea por la izquierda. */
export function tracePrune(trace: MainTrace, now: number, spanMs = TRACE_SPAN_MS): MainTrace {
  const edge = now - spanMs * TRACE_NOW_AT;
  const spans = trace.spans.filter((s) => s.end === null || s.end > edge);
  return spans.length === trace.spans.length ? trace : { ...trace, spans };
}

/** Cuánto tardó (o lleva, si sigue corriendo). */
export const spanMs = (s: TraceSpan, now: number): number => (s.end ?? now) - s.start;

/** Un tiempo para leer de un vistazo: "420 ms", "3,2 s". */
export function formatMs(ms: number): string {
  const n = Math.max(0, Math.round(ms));
  if (n < 1000) return `${n} ms`;
  return `${(n / 1000).toLocaleString('es', { maximumFractionDigits: 1 })} s`;
}

/** Something you can answer main: it is said and done at once (the button is the action). */
export interface IntroReply {
  id: 'greet' | 'code' | 'five' | 'box' | 'click' | 'key' | 'long';
  text: string;
}

const HEART: IntroReply = { id: 'click', text: 'Toco el corazón' };
const KEY: IntroReply = { id: 'key', text: 'Escribo algo' };

/** A step of the level: a single idea, told by main in a few words. */
export interface IntroStep {
  id: 'hello' | 'code' | 'loop' | 'paint' | 'input' | 'freeze' | 'recap';
  /** Short: the name of the step in the timeline. */
  title: string;
  /** What main says when the step opens. */
  lines: readonly string[];
  /** What you can answer; the first one is what moves the story on. */
  replies: readonly IntroReply[];
  /**
   * What main says once your answer is done. It stays above the first words of the next
   * step, smaller, so the talk reads as one.
   */
  after: string;
}

export const INTRO_STEPS: readonly IntroStep[] = [
  {
    id: 'hello',
    title: 'Este es main',
    lines: [
      '¡Hola! Soy main, el hilo principal de tu página.',
      'Un hilo hace las cosas de a una, en orden.',
    ],
    replies: [{ id: 'greet', text: '¡Hola, main!' }],
    after: '¡Jiji! Ese toque también lo atendí yo.',
  },
  {
    id: 'code',
    title: 'Corre tu JavaScript',
    lines: ['Tu JavaScript, por ejemplo, lo leo yo.', 'Pasame ese código y mirá cómo lo hago.'],
    replies: [{ id: 'code', text: 'Tomá, leé este código' }],
    after: '¡Listo! Nunca leo dos líneas a la vez.',
  },
  {
    id: 'loop',
    title: 'La fila de tareas',
    lines: ['¿Y si me llegan muchas cosas juntas?', 'Esperan en una fila, y tomo la primera.'],
    replies: [{ id: 'five', text: 'Ahí van cinco tareas juntas' }],
    after: '¡Las cinco, listas! En orden y de a una.',
  },
  {
    id: 'paint',
    title: 'Pinta la pantalla',
    lines: [
      'También dibujo lo que ves en la pantalla.',
      'Si algo cambia, lo pinto de nuevo en tres pasos.',
    ],
    replies: [{ id: 'box', text: 'Cambiá la caja' }],
    after: '¡Listo, pintado! Eso también es trabajo mío.',
  },
  {
    id: 'input',
    title: 'Atiende clics y teclas',
    lines: [
      'Y cuando tocás algo, te contesto yo.',
      'Ahora estoy libre: tocá el corazón o escribí algo.',
    ],
    replies: [HEART, KEY],
    after: '¿Viste qué rápido? No tenía nada más que hacer.',
  },
  {
    id: 'freeze',
    title: 'Una tarea larga lo congela',
    lines: [
      'Lo malo es cuando me dan algo muy largo.',
      'Dámelo y, mientras tanto, tocá el corazón.',
    ],
    replies: [{ id: 'long', text: 'Tomá una tarea larga' }, HEART, KEY],
    after: '¡Uf! Mientras hacía eso, tu página estuvo congelada.',
  },
  {
    id: 'recap',
    title: 'Ya conocés a main',
    lines: [
      'Código, fila, pintar y clics: todo pasa por mí.',
      'Por eso lo pesado se lo paso a un worker.',
      'Vení, que te lo muestro de verdad.',
    ],
    replies: [],
    after: '',
  },
];

/** While main is frozen he can't talk: this tells what is going on, and what waits for him. */
export function frozenLines(waiting: number): readonly string[] {
  const what = 'Main está congelado: no puede contestar.';
  if (waiting <= 0) return [what, 'Tocá el corazón y fijate qué pasa.'];
  if (waiting === 1) return [what, 'Tu toque quedó esperando en la fila.'];
  return [what, `Ya son ${waiting} los que esperan en la fila.`];
}

/** El paso que sigue (o null al final). */
export function nextStep(i: number, steps: readonly IntroStep[] = INTRO_STEPS): number | null {
  return i + 1 < steps.length ? i + 1 : null;
}

/** Un índice de paso válido, venga de donde venga (teclado, URL vieja). */
export function clampStep(i: number, steps: readonly IntroStep[] = INTRO_STEPS): number {
  return Math.min(Math.max(Math.round(i) || 0, 0), steps.length - 1);
}
