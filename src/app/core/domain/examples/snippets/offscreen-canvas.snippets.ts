/**
 * Lesson 14, painting from another thread: OffscreenCanvas.
 */
export const OFFSCREEN_CANVAS_SNIPPETS: Record<string, string> = {
  'main.js': `// El <canvas> está en la página, pero lo va a dibujar el worker.
const canvas = document.querySelector('canvas');
// Le cedemos el control. Es para siempre: main ya no puede dibujarlo.
const offscreen = canvas.transferControlToOffscreen();

const worker = new Worker(
  new URL('./clock.worker.js', import.meta.url),
  { type: 'module' },
);
// Se transfiere (segundo argumento): no se puede copiar.
worker.postMessage({ canvas: offscreen }, [offscreen]);`,

  'clock.worker.js': `// El worker dibuja solo, cuadro por cuadro, sin tocar la página.
let ctx;
addEventListener('message', ({ data }) => {
  ctx = data.canvas.getContext('2d');
  requestAnimationFrame(cuadro); // también existe en un worker
});

function cuadro(ahora) {
  dibujarReloj(ctx, ahora); // aunque main se congele, esto sigue
  requestAnimationFrame(cuadro);
}`,
};
