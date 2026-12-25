import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** `line` is only a stroke; `dot`, a stroke with the color of the ink and a round end. */
type Fill =
  | 'white'
  | 'sky'
  | 'rust'
  | 'gold'
  | 'skin'
  | 'wood'
  | 'leaf'
  | 'leaf-2'
  | 'orange'
  | 'orange-2'
  | 'sand'
  | 'ink'
  | 'line'
  | 'shine'
  | 'drop';
type Piece = readonly [Fill, string];

const circle = (cx: number, cy: number, r: number) =>
  `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 -${r * 2} 0Z`;

/** What is found on the way to the orange, in a box of 100 x 100, from the back to the front. */
const PICTURES: Readonly<Record<string, readonly Piece[]>> = {
  nube: [
    ['drop', 'M32 80L28 91M51 80L47 91M70 80L66 91'],
    [
      'sky',
      'M27 72C11 73 4 59 12 48C7 32 24 22 36 30C41 12 66 11 71 29C87 25 97 40 90 53C97 64 88 73 75 72Z',
    ],
    ['shine', 'M30 42Q34 35 42 37M54 26Q61 22 65 29'],
  ],
  nave: [
    ['gold', 'M38 77Q41 90 50 97Q59 90 62 77Z'],
    ['sand', 'M45 77Q46 85 50 89Q54 85 55 77Z'],
    ['rust', 'M36 52L18 72L20 84L38 74ZM64 52L82 72L80 84L62 74Z'],
    ['white', 'M50 5C68 20 72 48 64 78H36C28 48 32 20 50 5Z'],
    ['rust', 'M50 5C59 12 64 21 66.5 31H33.5C36 21 41 12 50 5Z'],
    ['sky', circle(50, 48, 9)],
    ['shine', 'M45.5 47Q46 43.5 49.5 43'],
  ],
  nariz: [
    [
      'skin',
      'M50 8C41 8 39 21 38 35C37 49 21 54 19 68C17 82 31 88 40 81C45 91 55 91 60 81C69 88 83 82 81 68C79 54 63 49 62 35C61 21 59 8 50 8Z',
    ],
    ['ink', 'M30 73Q35 65 41 72Q36 78 30 73ZM70 73Q65 65 59 72Q64 78 70 73Z'],
    ['shine', 'M47 22Q46 38 42 49'],
    ['line', 'M25 60Q28 55 33 53M75 60Q72 55 67 53'],
  ],
  naranjo: [
    ['line', 'M22 94H78'],
    ['wood', 'M43 60L40 94H60L57 60Z'],
    [
      'leaf',
      'M50 6C32 4 23 16 25 26C9 30 7 52 24 57C32 71 68 71 76 57C93 52 91 30 75 26C77 16 68 4 50 6Z',
    ],
    [
      'orange',
      circle(37, 27, 7) +
        circle(63, 24, 7) +
        circle(52, 45, 7) +
        circle(27, 45, 6.5) +
        circle(75, 44, 6.5),
    ],
    ['shine', 'M34.5 25.5v.1M60.5 22.5v.1M49.5 43.5v.1M25 43.5v.1M73 42.5v.1'],
  ],
  naranja: [
    ['orange', circle(50, 57, 36)],
    ['orange-2', 'M84 45C92 72 72 96 46 93C70 88 85 70 84 45Z'],
    ['line', 'M50 24Q51 16 46 10'],
    ['leaf-2', 'M51 22C55 5 76 1 90 9C84 26 67 32 51 22Z'],
    ['line', 'M57 20Q69 12 80 12'],
    ['shine', 'M23 54Q26 37 41 30'],
    ['line', 'M38 62v.1M50 74v.1M56 56v.1M35 78v.1M66 66v.1M46 45v.1'],
  ],
};
/** Whatever has no drawing of its own: a photo that is not there. */
const NO_PICTURE: readonly Piece[] = [
  ['white', 'M8 18H92V82H8Z'],
  ['gold', circle(68, 37, 7)],
  ['sand', 'M8 82V74L34 44L52 66L64 54L92 78V82Z'],
];

/** The drawing of a thing of the search in lesson 11. What it measures is up to whoever has it. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-search-picture',
  template: `
    <svg viewBox="0 0 100 100" aria-hidden="true">
      @for (piece of pieces(); track $index) {
        <path [attr.data-fill]="piece[0]" [attr.d]="piece[1]" />
      }
    </svg>
  `,
  styles: `
    :host {
      display: block;
    }
    svg {
      display: block;
      width: 100%;
      height: 100%;
      overflow: visible;
    }
    path {
      stroke: var(--ink);
      stroke-width: 3.6;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    [data-fill='white'] {
      fill: #fffdf9;
    }
    [data-fill='sky'] {
      fill: var(--pp-sky);
    }
    [data-fill='rust'] {
      fill: var(--pp-rust);
    }
    [data-fill='gold'] {
      fill: #f3c24f;
    }
    [data-fill='sand'] {
      fill: var(--pp-sand);
    }
    [data-fill='skin'] {
      fill: #efbf9c;
    }
    [data-fill='wood'] {
      fill: #b98a5e;
    }
    [data-fill='leaf'] {
      fill: #a9cf8d;
    }
    [data-fill='leaf-2'] {
      fill: #7fb768;
    }
    [data-fill='orange'] {
      fill: #f7983a;
    }
    [data-fill='orange-2'] {
      fill: #dd7a1f;
      stroke: none;
    }
    [data-fill='ink'] {
      fill: var(--ink);
      stroke: none;
    }
    [data-fill='line'],
    [data-fill='shine'],
    [data-fill='drop'] {
      fill: none;
    }
    [data-fill='line'] {
      stroke-width: 3;
    }
    [data-fill='shine'] {
      stroke: #fffdf9;
      stroke-width: 5;
    }
    [data-fill='drop'] {
      stroke: #6f9fd0;
      stroke-width: 5;
    }
  `,
})
export class SearchPicture {
  readonly thing = input.required<string | undefined>();
  protected readonly pieces = computed(() => PICTURES[this.thing() ?? ''] ?? NO_PICTURE);
}
