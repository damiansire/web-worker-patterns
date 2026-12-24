import { TestBed } from '@angular/core/testing';
import { WorkerExample } from '../domain/examples/example.model';
import { SharedWorkerDemoService } from './shared-worker-demo.service';

class FakePort {
  onmessage: ((event: MessageEvent) => void) | null = null;
  posted: unknown[] = [];
  closed = false;
  postMessage(message: unknown): void {
    this.posted.push(message);
  }
  close(): void {
    this.closed = true;
  }
  tell(news: object): void {
    this.onmessage?.({ data: news } as MessageEvent);
  }
}
class FakeSharedWorker {
  readonly port = new FakePort();
  onerror: ((event: Event) => void) | null = null;
}

describe('SharedWorkerDemoService', () => {
  let svc: SharedWorkerDemoService;
  let created: FakeSharedWorker[];
  const example: WorkerExample = {
    id: '08-shared-worker',
    order: 8,
    category: 'communication',
    i18nKey: 'examples.08-shared-worker',
    demo: 'shared-worker',
    sharedWorkerFactory: () => {
      const worker = new FakeSharedWorker();
      created.push(worker);
      return worker as unknown as SharedWorker;
    },
    snippets: {},
  };

  beforeEach(() => {
    created = [];
    TestBed.configureTestingModule({});
    svc = TestBed.inject(SharedWorkerDemoService);
  });
  afterEach(() => {
    svc.close();
    vi.unstubAllGlobals();
  });

  it('without SharedWorker it says so, and the drawn tab follows the same rules', () => {
    svc.open(example);
    expect(created).toHaveLength(0);
    expect(svc.drawn()).toBe(true);
    expect(svc.others()).toBe(1);

    svc.add();
    expect([svc.count(), svc.lastByMe()]).toEqual([1, true]);
    svc.add(true);
    expect([svc.count(), svc.lastByMe()]).toEqual([2, false]);
    expect(svc.together()).toBe(true);
  });

  describe('with a real one', () => {
    let port: FakePort;
    beforeEach(() => {
      vi.stubGlobal('SharedWorker', FakeSharedWorker);
      svc.open(example);
      port = created[0].port;
      port.tell({ you: 1, count: 3, tabs: [1], lastBy: null });
    });

    it('the number comes from the worker: adding is only asking for it', () => {
      expect([svc.drawn(), svc.count(), svc.others()]).toEqual([false, 3, 0]);
      svc.add();
      expect(port.posted).toEqual(['add']);
      expect(svc.count()).toBe(3);
    });

    it('it is done when the number changes with another tab connected, not before', () => {
      port.tell({ you: 1, count: 4, tabs: [1], lastBy: 1 });
      port.tell({ you: 1, count: 4, tabs: [1, 2], lastBy: 1 });
      expect(svc.others()).toBe(1);
      expect(svc.together()).toBe(false);
      port.tell({ you: 1, count: 5, tabs: [1, 2], lastBy: 2 });
      expect(svc.together()).toBe(true);
      expect(svc.lastByMe()).toBe(false);
    });

    it('a tab that closes says goodbye: the worker does not count it any more', () => {
      dispatchEvent(new Event('pagehide'));
      expect(port.posted).toEqual(['bye']);
      expect(port.closed).toBe(true);
    });

    it('if its file does not load, the lesson goes on drawn', () => {
      created[0].onerror?.(new Event('error', { cancelable: true }));
      expect(svc.drawn()).toBe(true);
      svc.add();
      expect(svc.together()).toBe(true);
    });
  });
});
