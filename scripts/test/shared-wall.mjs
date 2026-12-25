// Example 12, played for real: two workers paint the same memory, taking turns.
// Shared by e2e-demos (before publishing) and e2e-coi (on the published site), so that
// a change in the lesson breaks the first one and not only the one that runs too late.

/** Paints the wall with turns. Expects the page to be already on example 12. */
export async function paintWallWithTurns(page) {
  await page.getByRole('button', { name: 'Con turnos' }).click();
  await page.waitForSelector('text=24 de 24', { timeout: 30_000 });
  const painters = await page.locator('.w-wall b').allInnerTexts();
  return {
    bricks: painters.length,
    painters: new Set(painters).size,
    workers: page.workers().length,
  };
}
