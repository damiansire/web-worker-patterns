import { lengthFor, plain, searchIn, WORDS } from './search.worker.logic';

const search = (text: string) => searchIn(WORDS.length, text);

describe('the search of lesson 11', () => {
  it('every letter of "naranja" finds other things, and only the whole word finds the orange', () => {
    const steps = ['n', 'na', 'nar', 'nara', 'naran', 'naranj'].map(search);
    expect(steps.map(([first]) => first)).toEqual([
      'nube',
      'nave',
      'nariz',
      'naranjo',
      'naranjo',
      'naranjo',
    ]);
    expect(steps.flat()).not.toContain('naranja');
    expect(search('naranja')[0]).toBe('naranja');
  });

  it('gives three at most, and forgives typos', () => {
    expect(search('n')).toHaveLength(3);
    expect(search('narnja')).toContain('naranja');
    expect(search('elefnte')[0]).toBe('elefante');
  });

  it('what is not there is not found', () => {
    expect(search('xyz')).toEqual([]);
  });

  it('a longer list finds the same', () => {
    expect(searchIn(WORDS.length * 9 + 5, 'nar')).toEqual(search('nar'));
  });

  it('compares without accents nor capital letters, but ñ is another letter', () => {
    expect(plain(' Lápiz')).toBe('lapiz');
    expect(plain('ARAÑA')).toBe('araña');
    expect(search(plain('Araña'))[0]).toBe('araña');
  });

  it('there is nothing twice in the list', () => {
    expect(new Set(WORDS).size).toBe(WORDS.length);
  });

  it('the list is as long as the device needs', () => {
    const taking = (ms: number) => {
      let time = 0;
      return () => (time += ms);
    };
    const quick = lengthFor(500, taking(5));
    expect(quick).toBeGreaterThan(lengthFor(500, taking(50)) * 9);
    expect(lengthFor(500, taking(1e9))).toBe(WORDS.length);
  });
});
