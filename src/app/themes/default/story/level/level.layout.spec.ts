import { sidePlaceFor, viewFor } from './level.layout';

describe('level layout', () => {
  // The room a level gets on each screen, with the list at the side or without it.
  it.each([
    ['un monitor', 2952, 1355, 'wide', 'beside'],
    ['una laptop', 1367, 875, 'wide', 'beside'],
    ['una laptop chica', 1062, 768, 'wide', 'over'],
    ['un celular acostado', 828, 390, 'wide', 'over'],
    ['un celular chico acostado', 614, 360, 'wide', 'over'],
    ['un celular', 374, 844, 'tall', 'below'],
    ['una tableta parada', 804, 1180, 'tall', 'below'],
  ] as const)('en %s la charla y el código van donde entran', (_, width, height, view, place) => {
    expect(viewFor(width, height)).toBe(view);
    expect(sidePlaceFor(width, height)).toBe(place);
  });

  it('abrir el código nunca cambia de lugar la charla', () => {
    for (let width = 320; width < 3400; width += 20) {
      for (const height of [390, 640, 768, 875, 1355]) {
        if (sidePlaceFor(width, height) !== 'beside') continue;
        const side = Math.min(760, Math.max(340, width * 0.29));
        expect(viewFor(width - side, height)).toBe(viewFor(width, height));
      }
    }
  });
});
