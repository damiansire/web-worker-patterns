/**
 * What main and the worker say in each lesson: pure logic, from what happened to what is said.
 * One idea per line, twelve words at most (`lesson-lines.spec.ts` counts them), and nothing
 * that was not measured: the numbers come from the demo.
 */
export interface Line {
  who: 'main' | 'worker';
  text: string;
}

const main = (text: string): Line => ({ who: 'main', text });
const worker = (text: string): Line => ({ who: 'worker', text });

/** Lesson 08: one number, kept by one worker, for every tab. */
export function sharedTabsLine(s: {
  drawn: boolean;
  others: number;
  count: number;
  together: boolean;
}): Line {
  if (s.together) return worker('El número lo guardo yo: es uno solo para todas.');
  if (s.drawn) return main('Este navegador no tiene SharedWorker. Te lo dibujo.');
  if (s.others) return main('Ya hay otra pestaña. Sumá en cualquiera.');
  return s.count
    ? worker('Anotado. Ahora abrí otra pestaña.')
    : main('Abrí otra pestaña y sumá en cualquiera de las dos.');
}

/** Lesson 03: a letter goes and its answer comes back. */
export function messageLine(s: { empty: boolean; failed: boolean; answered: boolean }): Line {
  if (s.failed) return main('El worker no pudo contestar.');
  if (s.empty) return main('Escribí algo primero.');
  return s.answered ? worker('Te lo devuelvo en mayúsculas.') : main('Mandale algo al worker.');
}
