/**
 * Corre `run` recién DESPUÉS de que el navegador pinte el próximo frame.
 *
 * Las demos que congelan el main primero cambian un estado ("CONGELADO") y después
 * bloquean. Si las dos cosas pasan en la misma tarea, el navegador nunca llega a
 * pintar ese estado: la pantalla muestra "la UI responde" durante todo el freeze,
 * lo contrario de la lección. El rAF corre justo antes del pintado y el
 * `setTimeout` encola una tarea para después: ahí el frame ya está en pantalla.
 */
export function afterNextPaint(run: () => void): void {
  if (typeof requestAnimationFrame === 'undefined') {
    setTimeout(run, 0);
    return;
  }
  requestAnimationFrame(() => setTimeout(run, 0));
}
