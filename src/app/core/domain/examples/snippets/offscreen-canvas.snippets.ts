/**
 * Lesson 14, painting from another thread: OffscreenCanvas.
 */
export const OFFSCREEN_CANVAS_SNIPPETS: Record<string, string> = {
  'main.js': `// El <canvas> está en la página, pero lo pinta el
// worker.
const canvas = document.querySelector('canvas');
// Le damos el control. Es para siempre: main ya no
// puede pintarlo.
const cedido = canvas.transferControlToOffscreen();

const worker = new Worker(
  new URL('./reloj.worker.js', import.meta.url),
  { type: 'module' },
);
// Se da, no se copia: por eso va en la lista del
// final.
worker.postMessage({ canvas: cedido }, [cedido]);`,

  'reloj.worker.js': `// Pinta cuadro por cuadro, sin tocar la página.
let lapiz;

addEventListener('message', ({ data }) => {
  lapiz = data.canvas.getContext('2d');
  requestAnimationFrame(cuadro); // acá también hay
});

function cuadro(ahora) {
  const { width, height } = lapiz.canvas;
  const angulo = ahora / 1000;
  lapiz.clearRect(0, 0, width, height);
  lapiz.beginPath();
  lapiz.moveTo(width / 2, height / 2);
  lapiz.lineTo(
    width / 2 + Math.cos(angulo) * height * 0.4,
    height / 2 + Math.sin(angulo) * height * 0.4,
  );
  lapiz.stroke();
  // Aunque main esté ocupado, sigue.
  requestAnimationFrame(cuadro);
}`,
};
