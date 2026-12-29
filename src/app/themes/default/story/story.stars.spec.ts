import {
  countStars,
  GOALS,
  MISSED,
  nextStar,
  STAR_IDS,
  STAR_NAMES,
  StarFacts,
  StarId,
  starsBefore,
  starsOf,
  starsTell,
  WAY_OUT,
} from './story.stars';

/** A save from before the stars had a name. */
const facts = (walkedIds: readonly string[], challenge = false): StarFacts => ({
  walked: (id) => walkedIds.includes(id),
  challenge,
});

/** The stars as they were counted at first: cleared, every path walked, and the challenge. */
const starsAtFirst = (paths: readonly string[], goal: string, was: StarFacts): number =>
  [was.walked(goal), paths.every((id) => was.walked(id)), was.challenge].filter(Boolean).length;

/** The paths each level saved then, and the one that cleared it. */
const OLD: Record<keyof typeof GOALS, { paths: string[]; goal: string }> = {
  prologue: { paths: ['main', 'worker'], goal: 'worker' },
  counter: { paths: ['main', 'worker'], goal: 'worker' },
  queue: { paths: ['block'], goal: 'block' },
  fan: { paths: ['main', 'worker'], goal: 'worker' },
};

describe('story stars', () => {
  it('un nivel guarda todos los caminos que guardaba antes', () => {
    for (const [scene, { paths }] of Object.entries(OLD)) {
      expect(GOALS[scene as keyof typeof GOALS].paths).toEqual(expect.arrayContaining(paths));
    }
  });

  it('son las mismas tres en todos los niveles, y main pide la que falta en un globo', () => {
    for (const goals of Object.values(GOALS)) {
      STAR_IDS.forEach((id, i) => {
        const stars = starsOf(goals, STAR_IDS.slice(0, i));
        expect(stars.map((star) => star.id)).toEqual(STAR_IDS);
        const said = starsTell(stars);
        // It calls them by the name they have next to their empty place.
        expect(said).toContain(STAR_NAMES[id]);
        expect(said.split(/\s+/).length, said).toBeLessThanOrEqual(12);
      });
    }
  });

  it('con las tres no falta ninguna: invita a jugarlo otra vez', () => {
    expect(starsTell(starsOf(GOALS.fan, STAR_IDS))).toContain('otra vez');
  });

  it('el nivel guarda dónde quedaste, con qué se da por hecho y lo que guardaba antes', () => {
    for (const { paths, goal, before } of Object.values(GOALS)) {
      const used = [WAY_OUT, MISSED, goal, ...before.saw, ...before.fixed];
      expect(paths).toEqual(expect.arrayContaining(used));
    }
  });

  it('se cuentan las que se ganaron, en cualquier orden, y falta la primera que no', () => {
    const next = (...won: StarId[]) => {
      const stars = starsOf(GOALS.prologue, won);
      return [countStars(stars), nextStar(stars)?.id ?? null];
    };
    expect(next()).toEqual([0, 'solved']);
    expect(next('solved')).toEqual([1, 'first']);
    expect(next('first', 'solved')).toEqual([2, 'hard']);
    expect(next('hard', 'solved')).toEqual([2, 'first']);
    expect(next(...STAR_IDS)).toEqual([3, null]);
  });

  it('un guardado de antes tiene las mismas, y le falta lo mismo que le faltaba', () => {
    expect(starsBefore(GOALS.fan, facts(['main', 'worker'], true))).toEqual(STAR_IDS);
    // The question was all there was left to do, and it still is.
    expect(starsBefore(GOALS.fan, facts(['main', 'worker']))).toEqual(['first', 'hard']);
    expect(starsBefore(GOALS.queue, facts(['block']))).toEqual(['first', 'hard']);
    expect(starsBefore(GOALS.queue, facts(['seen']))).toEqual(['hard']);
    expect(starsBefore(GOALS.fan, facts(['worker'], true))).toEqual(['solved', 'hard']);
    expect(starsBefore(GOALS.fan, facts([]))).toEqual([]);
  });

  it('ningún guardado de antes pierde una estrella ya ganada', () => {
    for (const [scene, goals] of Object.entries(GOALS)) {
      const { paths, goal } = OLD[scene as keyof typeof GOALS];
      for (let mask = 0; mask < 1 << (paths.length + 1); mask++) {
        const walkedIds = paths.filter((_, i) => mask & (1 << i));
        const was = facts(walkedIds, !!(mask & (1 << paths.length)));
        const now = countStars(starsOf(goals, starsBefore(goals, was)));
        expect(now, `${scene} con ${JSON.stringify(walkedIds)}`).toBeGreaterThanOrEqual(
          starsAtFirst(paths, goal, was),
        );
      }
    }
  });
});
