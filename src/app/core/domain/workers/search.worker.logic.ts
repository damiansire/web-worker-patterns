/**
 * The search of lesson 11, as a page would do it: it looks at a long list one by one and forgives
 * typos, because what it compares are the pairs of letters. The list is as long as this device
 * needs to take a while: the wait has to be a real one.
 *
 * With the same start, a word comes out before the ones that are after it here: that is why the
 * orange is the last of its own.
 */
export const WORDS = (
  'nube nuez nido nave nabo navaja nariz narval narciso naranjo naranjal naranjada naranja ' +
  'abeja ajo almeja ancla anillo araña arroz auto barco ballena banana bota burro casa cama ' +
  'cactus caracol camisa cereza conejo cubo corona cohete dado diente dinosaurio diamante ducha ' +
  'elefante escoba espejo estrella erizo flor foca faro fresa flauta gato globo gallina guitarra ' +
  'gorro hoja hueso huevo hongo helado hormiga isla iguana iglu jirafa jarra jugo jaula kiwi ' +
  'koala kayak luna leche lobo llave libro lluvia manzana mesa mono martillo moto maleta moneda ' +
  'mariposa oveja ojo oso ola olla oreja pera pato pelota perro pez pan pizza piano planta puerta ' +
  'paraguas queso rana reloj rosa rueda regla remo robot sol silla sapo sombrero sopa serpiente ' +
  'taza tigre tomate tren tortuga tijera trompeta tambor uva unicornio vaca vela vaso ventana ' +
  'waffle yate yogur zorro zapato zanahoria zapallo'
).split(' ');

/** How many come out. */
const SHOWN = 3;

/** As it is compared: small letters, without accents. */
export function plain(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/([^n])\p{M}/gu, '$1')
    .normalize('NFC');
}

/** The pairs of letters of a text. The first letter makes a pair with the start. */
function pairsOf(text: string): string[] {
  return Array.from(text, (letter, i) => (text[i - 1] ?? '^') + letter);
}

/**
 * Looks at the `length` things of the list, each with its number, and gives the ones most like
 * `text`. A thing has to share at least half of what was typed.
 */
export function searchIn(length: number, text: string): string[] {
  const asked = pairsOf(text);
  const shared = WORDS.map(() => 0);
  for (let i = 0; i < length; i++) {
    const word = i % WORDS.length;
    const pairs = new Set(pairsOf(`${WORDS[word]} ${i}`));
    let alike = 0;
    for (const pair of asked) if (pairs.has(pair)) alike++;
    if (alike > shared[word]) shared[word] = alike;
  }
  return WORDS.map((word, i) => ({ word, score: word === text ? Infinity : shared[i] }))
    .filter(({ score }) => score > 0 && score >= asked.length / 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, SHOWN)
    .map(({ word }) => word);
}

/** The short try from which the length of the list comes out. */
const TRY = 8_000;

/** How long the list has to be for a search to take about `ms` on this device. */
export function lengthFor(ms: number, now: () => number = () => performance.now()): number {
  searchIn(TRY, 'naranja'); // the first time is slower than all the others
  const start = now();
  searchIn(TRY, 'naranja');
  return Math.max(WORDS.length, Math.round((ms / Math.max(now() - start, 0.1)) * TRY));
}
