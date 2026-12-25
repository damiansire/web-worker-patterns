import { handed, nextOf, returned, Thing, THINGS, whatOf } from './transfer-things.logic';

const [heap, photo, portrait] = THINGS;
const boxed: Thing = { ...heap, loose: false };

describe('the things main hands over in lesson 07', () => {
  it('the loose things are a heap until they are in a box', () => {
    expect(THINGS.map(whatOf)).toEqual(['heap', 'photo', 'portrait']);
    expect(whatOf(boxed)).toBe('box');
  });

  it('a copy is for the worker and main keeps its own; what is given, is not main’s any more', () => {
    expect(handed(photo, 'copy')).toMatchObject({ mine: true, theirs: 'photo' });
    expect(handed(photo, 'give')).toMatchObject({ mine: false, theirs: 'photo' });
  });

  it('the copy of the worker does not change when main puts his things in a box', () => {
    expect({ ...handed(heap, 'copy'), loose: false }.theirs).toBe('heap');
  });

  it('loose things got there, but the page stopped: they are still to be sent', () => {
    expect(handed(heap, 'copy').sent).toBe(false);
    expect(handed(boxed, 'give').sent).toBe(true);
    expect(handed(boxed, 'copy').sent).toBe(true);
  });

  it('what main will need is copied; the rest can go either way', () => {
    expect(handed(portrait, 'give').sent).toBe(false);
    expect(handed(portrait, 'copy').sent).toBe(true);
    expect(handed(photo, 'give').sent).toBe(true);
    expect(handed(photo, 'copy').sent).toBe(true);
  });

  it('what comes back is main’s again, and it is still to be sent', () => {
    expect(returned(handed(portrait, 'give'))).toEqual(portrait);
  });

  it('main picks up the next one when the last was sent, until there is none', () => {
    const things = [handed(heap, 'copy'), photo, portrait];
    expect(nextOf(things, 'heap')).toBe('heap');
    expect(nextOf([handed(boxed, 'give'), photo, portrait], 'heap')).toBe('photo');
    expect(nextOf([heap, photo, handed(portrait, 'copy')], 'portrait')).toBe('heap');
    expect(
      nextOf(
        THINGS.map((t) => handed({ ...t, loose: false }, 'copy')),
        'photo',
      ),
    ).toBeNull();
  });
});
