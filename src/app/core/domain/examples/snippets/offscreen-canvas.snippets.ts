/**
 * Lesson 14, painting from another thread: OffscreenCanvas. A square that goes after the finger:
 * what is painted goes on with main busy, and where the finger is does not arrive.
 */
export const OFFSCREEN_CANVAS_SNIPPETS: Record<string, string> = {
  'main.js': `const canvas = document.querySelector('canvas');
// Le damos el control del canvas, para siempre:
// main ya no puede pintar ahí.
const cedido = canvas.transferControlToOffscreen();

const worker = new Worker(
  new URL('./puente.worker.js', import.meta.url),
  { type: 'module' },
);
// Se da, no se copia: por eso va en la lista del
// final.
worker.postMessage({ canvas: cedido }, [cedido]);

// El dedo lo oye main, y se lo cuenta al worker.
// Con main ocupado, esta noticia espera.
canvas.addEventListener('pointermove', (e) => {
  const dedo = { x: e.offsetX, y: e.offsetY };
  worker.postMessage({ dedo });
});`,

  'puente.worker.js': `let lapiz;
let x = 0;
let y = 0;
// Lo último que main le contó del dedo.
let dedo = { x: 40, y: 40 };

addEventListener('message', ({ data }) => {
  if (data.dedo) dedo = data.dedo;
  if (data.canvas) {
    lapiz = data.canvas.getContext('2d');
    // También existe adentro del worker.
    requestAnimationFrame(cuadro);
  }
});

function cuadro() {
  // Un paso hacia donde estaba el dedo.
  x += (dedo.x - x) * 0.1;
  y += (dedo.y - y) * 0.1;
  const { width, height } = lapiz.canvas;
  lapiz.clearRect(0, 0, width, height);
  lapiz.fillRect(x - 8, y - 8, 16, 16);
  // Aunque main esté ocupado, sigue.
  requestAnimationFrame(cuadro);
}`,
};
