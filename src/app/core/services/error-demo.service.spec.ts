import { TestBed } from '@angular/core/testing';
import { ErrorDemoService } from './error-demo.service';
import { WorkerExample } from '../domain/examples/example.model';

class FakeWorker {
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: { message?: string; preventDefault?: () => void }) => void) | null = null;
  posted: unknown[] = [];
  terminated = false;

  postMessage(message: unknown): void {
    this.posted.push(message);
  }
  terminate(): void {
    this.terminated = true;
  }
  // What the real worker would do with the last thing it got.
  succeed(keys: number): void {
    this.onmessage?.({ data: { type: 'result', keys } } as MessageEvent);
  }
  /** Tells whether main took care of it (otherwise it also shows up as an error of the page). */
  fail(message: string): boolean {
    let prevented = false;
    this.onerror?.({ message, preventDefault: () => (prevented = true) });
    return prevented;
  }
}

describe('ErrorDemoService', () => {
  let svc: ErrorDemoService;
  let fake: FakeWorker;
  let example: WorkerExample;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    svc = TestBed.inject(ErrorDemoService);
    fake = new FakeWorker();
    example = {
      id: '05-error-handling',
      order: 5,
      category: 'management',
      i18nKey: 'examples.05-error-handling',
      demo: 'error-handling',
      workerFactory: () => fake as unknown as Worker,
      snippets: {},
    };
    svc.open(example);
  });

  it('a text that can be read comes back with its keys counted', async () => {
    const outcome = svc.run('{"a":1,"b":2}');
    expect(fake.posted).toEqual([{ payload: '{"a":1,"b":2}' }]);
    fake.succeed(2);
    expect(await outcome).toEqual({ ok: true, keys: 2 });
  });

  it('an error nobody caught in the worker reaches main, with its message', async () => {
    const outcome = svc.run('{broken');
    expect(fake.fail('Uncaught SyntaxError: boom')).toBe(true);
    expect(await outcome).toEqual({ ok: false, message: 'Uncaught SyntaxError: boom' });
  });

  it('after an error the very same worker takes the next task', async () => {
    const broken = svc.run('{broken');
    fake.fail('boom');
    await broken;
    const good = svc.run('{"x":1}');
    fake.succeed(1);
    expect(await good).toEqual({ ok: true, keys: 1 });
    expect(fake.terminated).toBe(false);
  });

  it('a worker that did not load did not fail to read: it is said apart, and tried again', async () => {
    fake.fail('');
    expect(svc.error()).toContain('no se pudo cargar');
    expect(await svc.run('{"a":1}')).toBeNull();

    svc.open(example);
    const outcome = svc.run('{"a":1}');
    expect(svc.error()).toBeNull();
    fake.succeed(1);
    expect(await outcome).toEqual({ ok: true, keys: 1 });
  });

  it('one at a time: while the worker reads, another one does not go out', async () => {
    void svc.run('{"a":1}');
    expect(await svc.run('{"b":1}')).toBeNull();
    expect(fake.posted).toHaveLength(1);
  });

  it('reset ends the worker, and nobody is left waiting', async () => {
    const outcome = svc.run('{"a":1}');
    svc.reset();
    expect(await outcome).toBeNull();
    expect(fake.terminated).toBe(true);
    expect(await svc.run('{"a":1}')).toBeNull();
  });
});
