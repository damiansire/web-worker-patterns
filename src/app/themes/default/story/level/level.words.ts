/**
 * Words that not everybody knows, as main says them. They show underlined in the talk: whoever
 * wants to know taps them, and the rest just reads on.
 */
const WORDS: Readonly<Record<string, string>> = {
  hilo: 'Como un ovillo de trabajo: un hilo hace una cosa por vez.',
  worker: 'Otro hilo: trabaja aparte y no puede tocar la página.',
  compositor: 'El hilo que mueve lo que ya está pintado.',
  width: 'El ancho de algo. Si cambia, hay que pintar de nuevo.',
  left: 'El lugar de algo. Si cambia, hay que pintar de nuevo.',
  transform: 'Mueve, gira o estira lo que ya está pintado.',
  opacity: 'Cuánto se ve lo que ya está pintado.',
  JavaScript: 'El código de tu página. Lo corro yo.',
  CSS: 'El estilo de tu página. El navegador lo aplica solo.',
  'event loop': 'Tomo lo primero de la bandeja, lo hago, y vuelvo a mirar.',
  tic: 'El aviso del reloj: pasó medio segundo.',
};

/** The panel with the code, as main calls it: there it is a button, like the one of the bar. */
const CODE = '«Código»';

export interface Piece {
  text: string;
  /** What it means, if it is one of the words. */
  meaning?: string;
  /** Touching it opens the code. */
  opens?: boolean;
  /** The punctuation right after the word: it can't be left alone on the next line. */
  after?: string;
}

// Whole words only, with \p{L} because \b doesn't know about accents.
const FINDER = new RegExp(
  `(?<!\\p{L})(${[...Object.keys(WORDS), CODE].join('|')})(?!\\p{L})([.,:;!?…»)]*)`,
  'gu',
);

/** A line cut in pieces, with the words apart. Each one is marked once. */
export function pieces(line: string): Piece[] {
  const seen = new Set<string>();
  const cut: Piece[] = [];
  const parts = line
    .replace(/(\d) (?=\S)/g, '$1\xa0') // a number and what it counts stay together
    .split(FINDER);
  // Every three: what comes before a word, the word, and its punctuation.
  for (let i = 0; i < parts.length; i += 3) {
    const [text, word, after] = parts.slice(i, i + 3);
    if (text) cut.push({ text });
    if (!word) continue;
    if (word === CODE) cut.push({ text: CODE.slice(1, -1), opens: true, after });
    else if (seen.has(word)) cut.push({ text: word + after });
    else cut.push({ text: word, meaning: WORDS[word], after });
    seen.add(word);
  }
  return cut;
}

export const MEANINGS: readonly string[] = Object.values(WORDS);
