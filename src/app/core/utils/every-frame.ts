/** Calls `run` on every frame main gets to draw, until the function it returns is called. */
export function everyFrame(run: () => void): () => void {
  let id = requestAnimationFrame(function frame() {
    id = requestAnimationFrame(frame); // first, so `run` can be the one that stops it
    run();
  });
  return () => cancelAnimationFrame(id);
}
