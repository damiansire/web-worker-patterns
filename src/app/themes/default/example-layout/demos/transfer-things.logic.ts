import type { Handing, ThingId } from '../../../../core/services/transfer-demo.service';

/** One of the things main has to hand over in lesson 07, and who has it now. */
export interface Thing {
  readonly id: ThingId;
  /** It is thousands of pieces, each one on its own: they are copied, but cannot be given. */
  readonly loose: boolean;
  /** Main already tried to give it like that. */
  readonly refused: boolean;
  /** Main is going to need it later. */
  readonly needed: boolean;
  readonly mine: boolean;
  /** What the worker has: what he was sent, whatever main does later with his own. */
  readonly theirs: What | null;
  /** It got there, the page did not stop for it, and main was not left without what it needs. */
  readonly sent: boolean;
}

const HERE = {
  loose: false,
  refused: false,
  needed: false,
  mine: true,
  theirs: null,
  sent: false,
};
/** All of them with main, as they are at the beginning. */
export const THINGS: readonly Thing[] = [
  { ...HERE, id: 'heap', loose: true },
  { ...HERE, id: 'photo' },
  { ...HERE, id: 'portrait', needed: true },
];

/** What it is right now: the same things are a heap, or a box. */
export type What = 'heap' | 'box' | 'photo' | 'portrait';

export function whatOf(thing: Thing): What {
  return thing.id === 'heap' && !thing.loose ? 'box' : thing.id;
}

/** The worker has it. Main too, if it was a copy. */
export function handed(thing: Thing, how: Handing): Thing {
  const gave = how === 'give';
  return {
    ...thing,
    mine: !gave,
    theirs: whatOf(thing),
    sent: gave ? !thing.needed : !thing.loose,
  };
}

/** The worker gave it back: main can send it again. */
export function returned(thing: Thing): Thing {
  return { ...thing, mine: true, theirs: null };
}

/** The one main picks up now: the same one until it is sent, and then the next that was not. */
export function nextOf(things: readonly Thing[], id: ThingId): ThingId | null {
  const left = things.filter((thing) => !thing.sent);
  return (left.find((thing) => thing.id === id) ?? left[0])?.id ?? null;
}
