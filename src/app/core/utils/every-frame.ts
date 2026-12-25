/** Calls `run` on every frame main gets to draw, until the function it returns is called. */
export function everyFrame(run: () => void): () => void {
  let id = requestAnimationFrame(function frame() {
    run();
    id = requestAnimationFrame(frame);
  });
  return () => cancelAnimationFrame(id);
}
