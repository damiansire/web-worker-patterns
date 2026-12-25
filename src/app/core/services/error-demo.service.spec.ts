import { TestBed } from '@angular/core/testing';
import { WorkerExample } from '../domain/examples/example.model';
import { ErrorDemoService, PATIENCE_MS } from './error-demo.service';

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
  says(news: string): void {
    this.onmessage?.({ data: news } as MessageEvent);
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
  let workers: FakeWorker[];
  let example: WorkerExample;
  let time: number;
  let frame: () => void;
  const worker = () => workers[workers.length - 1];
  const pass = (ms: number) => {
    time += ms;
    frame();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({});
    svc = TestBed.inject(ErrorDemoService);
    time = 1000;
    frame = () => undefined;
    svc.clock = () => time;
    svc.everyFrame = (run) => {
      frame = run;
      return () => (frame = () => undefined);
    };
    workers = [];
    example = {
      id: '05-error-handling',
      order: 5,
      category: 'management',
      i18nKey: 'examples.05-error-handling',
      demo: 'error-handling',
      workerFactory: () => {
        workers.push(new FakeWorker());
        return worker() as unknown as Worker;
      },
      snippets: {},
    };
    svc.open(example);
  });

  it('it is written down when it said that it was halfway, and when it finished', () => {
    svc.send('heavy');
    expect(worker().posted).toEqual([{ box: 'heavy' }]);
    pass(1800);
    worker().says('half');
    pass(1800);
    worker().says('done');
    expect(svc.report()).toEqual({ halfAt: 1800, end: { how: 'done', at: 3600 } });
    expect(svc.isWaiting()).toBe(false);
  });

  it('each piece of news starts the clock again: who takes longer but tells is not late', () => {
    svc.send('heavy');
    pass(1800);
    expect(svc.silence()).toBe(1800);
    worker().says('half');
    expect(svc.silence()).toBe(0);
    pass(1800);
    expect(svc.isLate()).toBe(false);
  });

  it('an error nobody caught in the worker reaches main by itself, and the worker goes on', () => {
    svc.send('broken');
    pass(4);
    expect(worker().fail('Uncaught SyntaxError: boom')).toBe(true);
    expect(svc.report()?.end).toEqual({
      how: 'failed',
      at: 4,
      message: 'Uncaught SyntaxError: boom',
    });
    svc.send('heavy');
    expect(worker().posted).toHaveLength(2);
    expect(workers).toHaveLength(1);
  });

  it('silence says nothing: the clock gets to its end, and stays there', () => {
    svc.send('endless');
    pass(PATIENCE_MS + 300);
    expect(svc.silence()).toBe(PATIENCE_MS);
    expect(svc.isLate()).toBe(true);
    expect(svc.isWaiting()).toBe(true);
  });

  it('who does not answer is ended, and another one takes its place', () => {
    svc.send('endless');
    pass(PATIENCE_MS);
    pass(600);
    svc.fire();
    expect(workers[0].terminated).toBe(true);
    expect(svc.report()?.end).toEqual({ how: 'fired', at: PATIENCE_MS + 600 });
    expect(svc.isLate()).toBe(false);

    svc.hire();
    expect(workers).toHaveLength(2);
    expect(svc.worker()).toBe(2);
    svc.send('heavy');
    expect(worker().posted).toEqual([{ box: 'heavy' }]);
  });

  it('what each box came to is kept, until it is sent again', () => {
    svc.send('broken');
    worker().fail('boom');
    svc.send('heavy');
    expect(svc.reports().broken?.end?.how).toBe('failed');
    worker().says('done');
    svc.send('broken');
    expect(svc.reports().broken).toEqual({});
    expect(svc.reports().heavy?.end?.how).toBe('done');
  });

  it('one at a time, and nobody is ended if nothing is expected of it', () => {
    svc.fire();
    expect(worker().terminated).toBe(false);
    svc.send('heavy');
    svc.send('broken');
    expect(worker().posted).toHaveLength(1);
  });

  it('a worker that did not load did not fail to read: it is said apart, and tried again', () => {
    worker().fail('');
    expect(svc.error()).toContain('no se pudo cargar');
    svc.send('heavy');
    expect(svc.isWaiting()).toBe(false);

    svc.open(example);
    svc.send('heavy');
    expect(svc.error()).toBeNull();
    expect(svc.isWaiting()).toBe(true);
  });

  it('reset ends the worker, and nobody comes in its place', () => {
    svc.send('endless');
    svc.reset();
    expect(worker().terminated).toBe(true);
    expect(svc.isWaiting()).toBe(false);
    svc.hire();
    expect(workers).toHaveLength(1);
  });
});
