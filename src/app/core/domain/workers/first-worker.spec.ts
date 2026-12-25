import { readFileSync } from 'node:fs';
import { PAGE_CODE, runFirstWorker, THROW_CODE, THROWS, WORKER_CODE } from './first-worker';
import { WorkerLike } from './worker-like';

/** The lines of a text, without what they are indented. */
const linesOf = (text: string) => text.split('\n').map((line) => line.trim());

/** Whether `text` has these lines, in this order, with others in between or not. */
function hasInOrder(text: string, lines: string[]): boolean {
  let from = 0;
  return lines.every((line) => {
    const at = text.indexOf(line, from);
    from = at + line.length;
    return at >= 0;
  });
}

describe('tu primer worker', () => {
  afterEach(() => vi.restoreAllMocks());

  it('worker.js, tal como se muestra, tira y contesta cuántos seises seguidos salieron', () => {
    const answers: number[] = [];
    // The text runs with its own `onmessage` and `postMessage`, as it would inside a worker.
    const start = new Function(
      'postMessage',
      `let onmessage; ${WORKER_CODE}\n${THROW_CODE}\nreturn onmessage;`,
    ) as (postMessage: (sixes: number) => void) => (message: { data: number }) => void;
    const receive = start((sixes) => answers.push(sixes));
    const dice = [6, 6, 1, 5, 6, 6, 6, 2, 6, 3];
    let next = 0;
    vi.spyOn(Math, 'random').mockImplementation(() => (dice[next++] - 0.5) / 6);
    receive({ data: dice.length });
    expect(next).toBe(dice.length);
    expect(answers).toEqual([3]);
  });

  it('la página le manda el número que después se corre de verdad', () => {
    const sent = /worker\.postMessage\((.+)\);/.exec(PAGE_CODE)?.[1];
    expect(Number(sent?.replaceAll('_', ''))).toBe(THROWS);
  });

  it('el archivo para llevarse tiene ese mismo código, en la parte que corre y en la que se copia', () => {
    const [toCopy, thatRuns] = readFileSync('public/mi-primer-worker.html', 'utf8')
      .replaceAll('&lt;', '<')
      .replaceAll('&gt;', '>')
      .split('\n    <script>');
    for (const code of [PAGE_CODE, WORKER_CODE, THROW_CODE]) {
      expect(hasInOrder(toCopy, linesOf(code))).toBe(true);
    }
    // The page that runs makes the file in memory, and says how that line is in a project.
    for (const line of [...linesOf(PAGE_CODE), ...linesOf(WORKER_CODE), ...linesOf(THROW_CODE)]) {
      expect(thatRuns).toContain(line);
    }
  });

  it('corre, y dice cuántos sacó y cuánto tardó', async () => {
    const worker = {
      onmessage: null,
      onerror: null,
      postMessage: vi.fn(),
      terminate: vi.fn(),
    } as unknown as WorkerLike;
    const { answer } = runFirstWorker(() => worker);
    expect(worker.postMessage).toHaveBeenCalledWith(THROWS);
    worker.onmessage?.({ data: 10 } as MessageEvent);
    expect(await answer).toEqual({ sixes: 10, ms: expect.any(Number) });
    expect(worker.terminate).toHaveBeenCalled();
  });

  it('si el navegador no lo deja arrancar, se sabe', async () => {
    const blocked = () => {
      throw new Error('blocked');
    };
    await expect(runFirstWorker(blocked).answer).rejects.toThrow('blocked');
  });
});
