import {
  countStars,
  GOALS,
  LevelGoals,
  nextStar,
  STAR_IDS,
  StarFacts,
  starsOf,
  starsTell,
} from './story.stars';

const facts = (over: Partial<StarFacts> & { walkedIds?: string[] } = {}): StarFacts => ({
  solved: false,
  walked: (id) => (over.walkedIds ?? []).includes(id),
  challenge: false,
  ...over,
});

/** The stars as they were counted before: cleared, every path walked, and the challenge. */
const starsBefore = (goals: { paths: readonly string[] }, was: StarFacts): number =>
  [was.solved, goals.paths.every((id) => was.walked(id)), was.challenge].filter(Boolean).length;

/** The paths each level saved before, and the one that cleared it. */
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
      const stars = starsOf(goals, facts());
      expect(stars.map((s) => s.id)).toEqual(STAR_IDS);
      stars.forEach((star, i) => {
        const said = starsTell(stars.map((s, j) => ({ ...s, earned: j < i })));
        expect(said).toContain(star.text);
        expect(said.split(/\s+/).length, said).toBeLessThanOrEqual(12);
      });
    }
  });

  it('con las tres no falta ninguna: invita a jugarlo otra vez', () => {
    const all = facts({ solved: true, walkedIds: ['main'], challenge: true });
    expect(starsTell(starsOf(GOALS.fan, all))).toContain('otra vez');
  });

  it('las dos primeras salen de caminos que el nivel guarda', () => {
    for (const goals of Object.values<LevelGoals>(GOALS)) {
      expect(goals.paths).toEqual(expect.arrayContaining([...goals.saw, ...goals.fixed]));
    }
  });

  it('se ganan de a una: verlo, arreglarlo y saber cuándo usarlo', () => {
    const none = starsOf(GOALS.prologue, facts());
    expect(countStars(none)).toBe(0);
    expect(nextStar(none)?.id).toBe('saw');

    const saw = starsOf(GOALS.prologue, facts({ walkedIds: ['main'] }));
    expect(countStars(saw)).toBe(1);
    expect(nextStar(saw)?.id).toBe('fixed');

    const fixed = starsOf(GOALS.prologue, facts({ solved: true, walkedIds: ['main', 'worker'] }));
    expect(countStars(fixed)).toBe(2);
    expect(nextStar(fixed)).toMatchObject({ id: 'knows', text: GOALS.prologue.asks.knows });

    const all = starsOf(
      GOALS.prologue,
      facts({ solved: true, walkedIds: ['main', 'worker'], challenge: true }),
    );
    expect(countStars(all)).toBe(3);
    expect(nextStar(all)).toBeNull();
  });

  it('quien arregló el nivel sin haberlo sufrido tiene la segunda y le falta la primera', () => {
    const stars = starsOf(GOALS.fan, facts({ solved: true, walkedIds: ['worker'] }));
    expect(countStars(stars)).toBe(1);
    expect(nextStar(stars)?.id).toBe('saw');
  });

  it('ningún guardado de antes pierde una estrella ya ganada', () => {
    for (const [scene, goals] of Object.entries(GOALS)) {
      const old = OLD[scene as keyof typeof GOALS];
      for (let mask = 0; mask < 1 << (old.paths.length + 1); mask++) {
        const walkedIds = old.paths.filter((_, i) => mask & (1 << i));
        const was = facts({
          walkedIds,
          solved: walkedIds.includes(old.goal),
          challenge: !!(mask & (1 << old.paths.length)),
        });
        const now = countStars(starsOf(goals, was));
        expect(now, `${scene} con ${JSON.stringify(walkedIds)}`).toBeGreaterThanOrEqual(
          starsBefore(old, was),
        );
      }
    }
  });
});
