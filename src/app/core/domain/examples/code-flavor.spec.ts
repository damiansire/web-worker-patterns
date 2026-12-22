import { inFlavor, Snippet } from './code-flavor';

const component: Snippet = {
  file: 'main.js',
  code: 'const worker = 1;',
  angular: { file: 'chat.ts', code: 'export class Chat {}', note: 'the component owns it' },
};
const worker: Snippet = { file: 'echo.worker.js', code: 'postMessage(1);', angular: 'same' };

describe('inFlavor', () => {
  it('shows the plain file when JavaScript is chosen', () => {
    expect(inFlavor(component, 'js')).toEqual({
      file: 'main.js',
      code: 'const worker = 1;',
      same: false,
    });
    expect(inFlavor(worker, 'js')).toMatchObject({ file: 'echo.worker.js', same: false });
  });

  it('swaps file, code and note when Angular is chosen', () => {
    expect(inFlavor(component, 'angular')).toEqual({
      file: 'chat.ts',
      code: 'export class Chat {}',
      note: 'the component owns it',
      same: false,
    });
  });

  it('keeps the code of a shared file, says so, and names it as the Angular CLI expects', () => {
    expect(inFlavor(worker, 'angular')).toEqual({
      file: 'echo.worker.ts',
      code: 'postMessage(1);',
      same: true,
    });
  });
});
