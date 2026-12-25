import { TestBed } from '@angular/core/testing';
import { BOX_BYTES, TransferDemoService } from './transfer-demo.service';
import { WorkerExample } from '../domain/examples/example.model';

/** Takes what is transferred for real (`structuredClone`), so the box of main is left empty. */
class FakeWorker {
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  received: { box: ArrayBuffer }[] = [];
  terminated = false;

  postMessage(message: { box: ArrayBuffer }, transfer: Transferable[] = []): void {
    this.received.push(transfer.length ? structuredClone(message, { transfer }) : message);
  }
  terminate(): void {
    this.terminated = true;
  }
  answer(): void {
    const bytes = this.received.at(-1)!.box.byteLength;
    this.onmessage?.({ data: { bytes } } as MessageEvent);
  }
}

describe('TransferDemoService', () => {
  let svc: TransferDemoService;
  let fake: FakeWorker;
  let example: WorkerExample;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    svc = TestBed.inject(TransferDemoService);
    let now = 0;
    svc.clock = () => (now += 15);
    fake = new FakeWorker();
    example = {
      id: '07-transferable-objects',
      order: 7,
      category: 'optimization',
      i18nKey: 'examples.07-transferable-objects',
      demo: 'transferable',
      workerFactory: () => fake as unknown as Worker,
      snippets: {},
    };
    svc.open(example);
  });

  it('it starts with a full box in main', () => {
    expect(svc.mainBytes()).toBe(BOX_BYTES);
    expect(fake.received).toHaveLength(0);
  });

  it('copied: main keeps its box, and what is measured is only what postMessage took', async () => {
    const got = svc.send('copy');
    expect(svc.mainBytes()).toBe(BOX_BYTES);
    expect(svc.mainMs()).toEqual({ copy: 15 });
    fake.answer();
    expect(await got).toBe(BOX_BYTES);
  });

  it('given: the worker has the whole box and main is left with 0 bytes', async () => {
    const got = svc.send('give');
    expect(svc.mainBytes()).toBe(0);
    fake.answer();
    expect(await got).toBe(BOX_BYTES);
    expect(svc.mainMs()).toEqual({ give: 15 });
  });

  it('to go again, main needs another box; what was measured stays', async () => {
    const got = svc.send('give');
    fake.answer();
    await got;
    svc.newBox();
    expect(svc.mainBytes()).toBe(BOX_BYTES);
    expect(svc.mainMs()).toEqual({ give: 15 });
  });

  it('if the worker fails nobody is left waiting', async () => {
    const got = svc.send('copy');
    fake.onerror?.({ message: 'boom' });
    expect(await got).toBeNull();
    expect(svc.error()).toBe('boom');

    void svc.send('copy');
    expect(svc.error()).toBeNull();
  });

  it('reset lets go of the box and of the worker', async () => {
    const got = svc.send('copy');
    svc.reset();
    expect(await got).toBeNull();
    expect(svc.mainBytes()).toBe(0);
    expect(fake.terminated).toBe(true);
  });
});
