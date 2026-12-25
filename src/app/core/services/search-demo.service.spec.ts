import { TestBed } from '@angular/core/testing';
import { WorkerExample } from '../domain/examples/example.model';
import { Keep, waitOf } from '../domain/search-round';
import { SEARCH_MS, SearchDemoService } from './search-demo.service';

/** Has its own line, like a real one, and does the first it has when it is told to. */
class FakeWorker {
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  line: string[] = [];
  mostWaiting = 0;
  terminated = false;

  postMessage({ command, text }: { command: string; text: string }): void {
    if (command !== 'search') return;
    this.line.push(text);
    this.mostWaiting = Math.max(this.mostWaiting, this.line.length);
  }
  terminate(): void {
    this.terminated = true;
  }
  answer(): void {
    const text = this.line.shift()!;
    this.onmessage?.({ data: { type: 'found', text, things: [text + '!'] } } as MessageEvent);
  }
}

describe('SearchDemoService', () => {
  let svc: SearchDemoService;
  let workers: FakeWorker[];
  let example: WorkerExample;
  let now: number;
  /** When the worker finishes what it has. */
  let ready: number;
  const worker = () => workers.at(-1)!;
  const searched = (keep: Keep) => svc.rounds()[keep]!.done.map(({ text }) => text);

  /** Time goes by, and the worker does what it has to: a search takes the same every time. */
  const goTo = (time: number) => {
    while (worker()?.line.length && ready <= time) {
      now = ready;
      worker().answer();
      ready = now + SEARCH_MS;
    }
    now = time;
  };
  const typed = (texts: string[], pace: number) => {
    for (const text of texts) {
      const idle = !worker()?.line.length;
      svc.typeByHand(example, text, now);
      if (idle) ready = now + SEARCH_MS;
      goTo(now + pace);
    }
  };

  beforeEach(() => {
    svc = TestBed.inject(SearchDemoService);
    now = 1000;
    ready = Infinity;
    workers = [];
    svc.clock = () => now;
    svc.pause = async (ms) => {
      if (worker().line.length === 1 && ready === Infinity) ready = now + SEARCH_MS;
      goTo(now + ms);
    };
    example = {
      id: '11-backpressure-scheduling',
      order: 11,
      category: 'advanced',
      i18nKey: 'examples.11-backpressure-scheduling',
      demo: 'search',
      workerFactory: () => {
        workers.push(new FakeWorker());
        return worker() as unknown as Worker;
      },
      snippets: {},
    };
  });
  afterEach(() => svc.reset());

  const write = async (keep: Keep) => {
    ready = Infinity;
    await svc.write(example, keep);
    goTo(Infinity);
    now = 100_000;
    return svc.rounds()[keep]!;
  };

  it('all of them: they pile up in the worker, and yours comes last', async () => {
    const round = await write('all');
    expect(searched('all')).toEqual(['n', 'na', 'nar', 'nara', 'naran', 'naranj', 'naranja']);
    expect(worker().mostWaiting).toBeGreaterThan(4);
    expect(waitOf(round)).toBe(7 * SEARCH_MS - 900);
    expect(svc.running()).toBe(false);
  });

  it('only the last: the worker never has more than one, and yours comes much sooner', async () => {
    const all = waitOf(await write('all'))!;
    const last = waitOf(await write('last'))!;
    expect(searched('last')).toEqual(['n', 'nara', 'naranja']);
    expect(worker().mostWaiting).toBeGreaterThan(1); // of the first round
    expect(last).toBeLessThan(all / 3);
    expect(svc.rounds().all).toBeDefined(); // to be compared
    expect(workers).toHaveLength(1);
  });

  it('the page shows each answer as it comes, also the ones nobody wants any more', async () => {
    const seen: string[] = [];
    const running = svc.write(example, 'all');
    await running;
    while (worker().line.length) {
      worker().answer();
      seen.push(svc.found()!.text);
    }
    expect(svc.text()).toBe('naranja');
    expect(seen.at(0)).not.toBe('naranja');
    expect(seen.at(-1)).toBe('naranja');
  });

  it('what somebody typed by hand is typed again the other way, letter by letter', async () => {
    const word = ['p', 'pe', 'per', 'pera'];
    typed(word, 100);
    goTo(100_000);
    expect(searched('all')).toEqual(word);

    await write('last');
    expect(svc.rounds().last!.typed).toEqual(svc.rounds().all!.typed);
    expect(searched('last').at(-1)).toBe('pera');
    expect(searched('last').length).toBeLessThan(word.length);
  });

  it('typed slowly nothing piles up: the word types itself, and the slow one is not compared', async () => {
    const word = ['p', 'pe', 'per', 'pera'];
    typed(word, SEARCH_MS + 300);
    expect(searched('all')).toEqual(word); // still the same word

    await write('last');
    expect(svc.rounds().last!.typed.at(-1)!.text).toBe('naranja');
    expect(svc.rounds().all).toBeUndefined();
    await write('all');
    expect(svc.rounds().last).toBeDefined();
  });

  it('another word by hand leaves nothing of the one before', async () => {
    await write('all');
    await write('last');
    typed(['p'], 100);
    expect(Object.keys(svc.rounds())).toEqual(['last']);
    expect(svc.rounds().last!.typed.map(({ text }) => text)).toEqual(['p']);
  });

  it('after a while, or another word, it starts again', () => {
    typed(['p', 'pe'], 100);
    goTo(50_000);
    typed(['per'], 100);
    expect(svc.rounds().all!.typed.map(({ text }) => text)).toEqual(['per']);
    goTo(51_000);
    typed(['s'], 100);
    expect(svc.rounds().all!.typed.map(({ text }) => text)).toEqual(['s']);
  });

  it('an empty box shows nothing once the worker is free', () => {
    typed(['p', ''], 100);
    expect(svc.found()).toBeNull();
    goTo(50_000);
    expect(svc.running()).toBe(false);
    expect(svc.found()).toBeNull();
  });

  it('the line has an end: it stops taking letters before the wait is endless', () => {
    for (let i = 0; i < 40; i++) svc.typeByHand(example, i % 2 ? 'pe' : 'p', now + i);
    expect(svc.full()).toBe(true);
    expect(worker().line.length).toBeLessThan(15);
  });

  it('while a word types itself, nobody else types and no other starts', async () => {
    const running = svc.write(example, 'all');
    svc.typeByHand(example, 'pera', now);
    await svc.write(example, 'last');
    await running;
    expect(svc.text()).toBe('naranja');
    expect(svc.rounds().last).toBeUndefined();
  });

  it('if the worker fails it says so, and it can be tried again', async () => {
    await svc.write(example, 'all');
    worker().onerror?.({ message: 'boom' });
    expect(svc.error()).toBe('boom');
    expect(svc.running()).toBe(false);
    expect(worker().terminated).toBe(true);

    await write('all');
    expect(svc.error()).toBeNull();
    expect(searched('all').at(-1)).toBe('naranja');
  });

  it('leaving halfway ends the worker and leaves nothing behind', async () => {
    const running = svc.write(example, 'all');
    svc.reset();
    await running;
    expect(worker().terminated).toBe(true);
    expect(svc.rounds()).toEqual({});
    expect(svc.text()).toBe('');
    expect(svc.running()).toBe(false);
  });
});
