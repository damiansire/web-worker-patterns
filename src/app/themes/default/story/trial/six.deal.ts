import type { Picture } from '../../../../core/domain/workers/chores.worker.logic';

/**
 * "Seis cajas": six jobs come down one at a time and the player decides who does each. What
 * happens to each one in each place, which ones come in a round, and how it went. Pure logic: the
 * screen only draws it.
 */
export type Place = 'main' | 'worker' | 'scissors' | 'trash';
export const PLACES: readonly Place[] = ['main', 'worker', 'scissors', 'trash'];

export type Kind = 'photo' | 'sum' | 'stars' | 'sort' | 'button';
/** The holes of the page: every job fills one. */
export type Slot = 'photo' | 'photo2' | 'total' | 'stars' | 'list' | 'button';

export interface Job {
  id: number;
  kind: Kind;
  slot: Slot;
  picture: Picture | null;
  /** What there is to add up. */
  numbers: readonly number[];
  /** The page asks for something it already has. */
  again: boolean;
}

interface Traits {
  /** On main it blocks the page. */
  heavy: boolean;
  /** It touches the page: a worker can't. */
  page: boolean;
  /** One piece: the scissors can't get in. */
  solid: boolean;
}

export const TRAITS: Readonly<Record<Kind, Traits>> = {
  photo: { heavy: true, page: false, solid: false },
  stars: { heavy: true, page: true, solid: false },
  sort: { heavy: true, page: false, solid: true },
  sum: { heavy: false, page: false, solid: false },
  button: { heavy: false, page: true, solid: false },
};

/** What becomes of a box. The first five get it done; with the rest, it comes back. */
export type Fate =
  'stuck' | 'quick' | 'away' | 'cut' | 'binned' | 'no-page' | 'solid' | 'tiny' | 'needed';

const BACK: ReadonlySet<Fate> = new Set<Fate>(['no-page', 'solid', 'tiny', 'needed']);
export const comesBack = (fate: Fate): boolean => BACK.has(fate);

export function fateOf(job: Job, place: Place): Fate {
  const { heavy, page, solid } = TRAITS[job.kind];
  switch (place) {
    case 'main':
      return heavy ? 'stuck' : 'quick';
    case 'worker':
      return page ? 'no-page' : 'away';
    case 'scissors':
      if (!heavy) return 'tiny';
      return solid ? 'solid' : 'cut';
    case 'trash':
      return job.again ? 'binned' : 'needed';
  }
}

/** Where it goes best. Sometimes there is more than one good answer. */
export function bestFor(job: Pick<Job, 'kind' | 'again'>): readonly Place[] {
  const { heavy, page, solid } = TRAITS[job.kind];
  if (job.again) return ['trash'];
  if (!heavy) return ['main'];
  if (page) return ['scissors'];
  return solid ? ['worker'] : ['worker', 'scissors'];
}

// ── The rounds ──
const PICTURES: readonly Picture[] = ['hills', 'sea', 'night'];
const SLOT_OF: Readonly<Record<Kind, Slot>> = {
  photo: 'photo',
  stars: 'stars',
  sort: 'list',
  sum: 'total',
  button: 'button',
};
/** The ones that take turns to stay out, from the second round on. */
const TAKE_TURNS: readonly Kind[] = ['button', 'sum', 'sort', 'stars'];

/** What the sum of each round adds up. */
const SUMS: readonly (readonly number[])[] = [
  [3, 2],
  [4, 5],
  [2, 6],
  [7, 1],
];

type Dealt = Omit<Job, 'id' | 'numbers'>;
const job = (kind: Kind, picture: Picture | null = null, slot = SLOT_OF[kind]): Dealt => ({
  kind,
  slot,
  picture,
  again: false,
});

/** The first round is always the same: each box breaks the rule the one before seemed to teach. */
const FIRST: readonly Dealt[] = [
  job('photo', 'hills'),
  job('sum'),
  job('stars'),
  { ...job('photo', 'hills'), again: true },
  job('sort'),
  job('button'),
];

function permutations<T>(list: readonly T[]): T[][] {
  if (list.length < 2) return [[...list]];
  return list.flatMap((first, i) =>
    permutations(list.filter((_, at) => at !== i)).map((rest) => [first, ...rest]),
  );
}

/** Asked for again only after it was done, and never the same answer twice in a row. */
function fair(jobs: readonly Dealt[]): boolean {
  const again = jobs.findIndex((j) => j.again);
  const original = jobs.findIndex((j) => !j.again && j.slot === jobs[again].slot);
  const answers = jobs.map((j) => bestFor(j).join());
  return again > original + 1 && answers.every((answer, i) => !i || answer !== answers[i - 1]);
}

/**
 * The six boxes of a round. From the second one on they come shuffled, and there are two photos:
 * one of them may come again, and the other only looks like it.
 */
export function dealFor(round: number, random: () => number = Math.random): Job[] {
  const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)];
  let jobs = FIRST;
  if (round > 1) {
    const out = TAKE_TURNS[(round - 2) % TAKE_TURNS.length];
    const photos = [
      job('photo', PICTURES[(round - 1) % PICTURES.length]),
      job('photo', PICTURES[round % PICTURES.length], 'photo2'),
    ];
    const rest = TAKE_TURNS.filter((kind) => kind !== out).map((kind) => job(kind));
    const sorted = rest.filter((j) => j.kind === 'sort');
    const again = { ...pick([...photos, ...sorted]), again: true };
    jobs = pick(permutations([...photos, ...rest, again]).filter(fair));
  }
  const numbers = SUMS[(round - 1) % SUMS.length];
  return jobs.map((j, id) => ({ ...j, id, numbers: j.kind === 'sum' ? numbers : [] }));
}

/** The holes a page has in a round. The button is always there: it is what you press at the end. */
export const slotsOf = (jobs: readonly Job[]): readonly Slot[] => [
  ...new Set<Slot>([...jobs.map((j) => j.slot), 'button']),
];

// ── How it went ──
export interface Given {
  job: Job;
  /** Every place it was sent to; it was done in the last one. */
  places: readonly Place[];
  /** For how long the page didn't answer because of it. */
  stuckMs: number;
}

/** Whoever did it in the end was the right one, whatever it took to get there. */
export const endedWell = ({ job: done, places }: Given): boolean => {
  const last = places.at(-1);
  return !!last && bestFor(done).includes(last);
};
export const wellPlaced = (given: Given): boolean => given.places.length === 1 && endedWell(given);

export interface Score {
  well: number;
  of: number;
  stuckMs: number;
}

/** Shorter than this, nobody can tell that the page stopped. */
const NOTICED_MS = 100;
export const noticedMs = ({ stuckMs }: Given): number => (stuckMs < NOTICED_MS ? 0 : stuckMs);

export function scoreOf(given: readonly Given[]): Score {
  return {
    well: given.filter(wellPlaced).length,
    of: given.length,
    stuckMs: given.reduce((ms, g) => ms + noticedMs(g), 0),
  };
}

/** The mistake to talk about: what held the page for the longest, or the first one there was. */
export function worstOf(given: readonly Given[]): Given | null {
  const wrong = given.filter((g) => !wellPlaced(g));
  const [worst] = wrong.sort((a, b) => noticedMs(b) - noticedMs(a) || a.job.id - b.job.id);
  return worst ?? null;
}
