import {
  countStars,
  GOALS,
  LevelGoals,
  MISSED,
  nextStar,
  STAR_IDS,
  StarFacts,
  StarId,
  starsBefore,
  starsOf,
  starsTell,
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
        expect(said).toContain(goals.asks[id]);
        expect(said.split(/\s+/).length, said).toBeLessThanOrEqual(12);
      });
    }
  });

  it('con las tres no falta ninguna: invita a jugarlo otra vez', () => {
    expect(starsTell(starsOf(GOALS.fan, STAR_IDS))).toContain('otra vez');
  });

  it('las dos primeras van con caminos que el nivel guarda, y errar es otro', () => {
    for (const goals of Object.values<LevelGoals>(GOALS)) {
      expect(goals.paths).toEqual(expect.arrayContaining([...goals.saw, ...goals.fixed, MISSED]));
    }
  });

  it('se cuentan las que se ganaron, en cualquier orden, y falta la primera que no', () => {
    const next = (...won: StarId[]) => {
      const stars = starsOf(GOALS.prologue, won);
      return [countStars(stars), nextStar(stars)?.id ?? null];
    };
    expect(next()).toEqual([0, 'saw']);
    expect(next('saw')).toEqual([1, 'fixed']);
    expect(next('fixed', 'saw')).toEqual([2, 'knows']);
    expect(next('knows', 'fixed')).toEqual([2, 'saw']);
    expect(next(...STAR_IDS)).toEqual([3, null]);
  });

  it('las de un guardado de antes salen de los caminos y de la última pregunta', () => {
    expect(starsBefore(GOALS.fan, facts(['worker']))).toEqual(['fixed']);
    expect(starsBefore(GOALS.fan, facts(['main', 'worker'], true))).toEqual(STAR_IDS);
    expect(starsBefore(GOALS.queue, facts(['block']))).toEqual(['saw', 'fixed']);
    expect(starsBefore(GOALS.queue, facts(['seen']))).toEqual(['saw']);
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
