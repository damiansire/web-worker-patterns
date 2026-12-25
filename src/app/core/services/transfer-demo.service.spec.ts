import { TestBed } from '@angular/core/testing';
import { TransferDemoService } from './transfer-demo.service';
import { WorkerExample } from '../domain/examples/example.model';

/** What a browser does with a message: `structuredClone` copies it, gives it, or refuses. */
class FakeWorker {
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  received: { thing?: unknown; back?: true }[] = [];
  terminated = false;

  postMessage(message: { thing?: unknown }, transfer: Transferable[] = []): void {
    this.received.push(structuredClone(message, { transfer }));
  }
  terminate(): void {
    this.terminated = true;
  }
  answer(data: unknown = { arrived: true }): void {
    this.onmessage?.({ data } as MessageEvent);
  }
}

const PHOTO = 16 * 1024 * 1024;

describe('TransferDemoService', () => {
  let svc: TransferDemoService;
  let fake: FakeWorker;

  /** Hands it over to a worker that answers. */
  const hand = async (...how: Parameters<TransferDemoService['hand']>) => {
    expect(await svc.hand(...how)).toBe('sent');
    fake.answer();
    expect(await svc.arrived()).toBe(true);
  };
  const last = () => fake.received.at(-1)!.thing;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    svc = TestBed.inject(TransferDemoService);
    let now = 0;
    svc.clock = () => (now += 15);
    svc.defer = (run) => run();
    svc.device = () => ({ memoryGb: 0.1, isPhone: true });
    fake = new FakeWorker();
    svc.open({
      id: '07-transferable-objects',
      order: 7,
      category: 'optimization',
      i18nKey: 'examples.07-transferable-objects',
      demo: 'transferable',
      workerFactory: () => fake as unknown as Worker,
      snippets: {},
    } satisfies WorkerExample);
    svc.gather();
  });

  it('loose things are not given: the browser refuses, and nothing left', async () => {
    expect(await svc.hand('heap', 'give')).toBe('refused');
    expect(fake.received).toHaveLength(0);
    expect(svc.busyMs()).toEqual({});
  });

  it('loose things are copied one by one, and meanwhile main is taken', async () => {
    const seen: boolean[] = [];
    svc.defer = (run) => {
      seen.push(svc.copying());
      run();
    };
    await hand('heap', 'copy');
    expect(seen).toEqual([true]);
    expect(svc.copying()).toBe(false);
    expect((last() as { things: unknown[] }[])[0].things).toHaveLength(25_000);
    expect(svc.busyMs().copy).toBeGreaterThan(0);
  });

  it('in one box they are given, and putting them in the box counts too', async () => {
    await svc.hand('heap', 'give');
    svc.pack('heap');
    await hand('photo', 'give');
    expect(svc.busyMs()).toEqual({ give: 15 }); // that box is not this one
    await hand('heap', 'give');
    expect((last() as ArrayBuffer).byteLength).toBe(25_000);
    expect(svc.busyMs()).toEqual({ give: 30 });
    expect(svc.paint('heap')).toBe(false);
  });

  it('a photo that was copied is still main’s; one that was given, is not', async () => {
    await hand('portrait', 'copy');
    expect((last() as ArrayBuffer).byteLength).toBe(PHOTO);
    expect(svc.paint('portrait')).toBe(true);
    expect(new Uint8Array(last() as ArrayBuffer)[0]).toBe(7); // what main paints is on its own

    await hand('photo', 'give');
    expect((last() as ArrayBuffer).byteLength).toBe(PHOTO);
    expect(svc.paint('photo')).toBe(false);
    expect(svc.busyMs()).toEqual({ copy: 15, give: 15 });
  });

  it('what was given can come back, whole', async () => {
    await hand('portrait', 'give');
    const given = last();
    const back = svc.takeBack('portrait');
    fake.answer({ thing: given });
    expect(await back).toBe(true);
    expect(fake.received.at(-1)).toEqual({ back: true });
    expect(svc.paint('portrait')).toBe(true);
  });

  it('gathering again brings all of them back, and forgets what was measured', async () => {
    await hand('photo', 'give');
    svc.gather();
    expect(svc.busyMs()).toEqual({});
    await hand('photo', 'give');
    expect((last() as ArrayBuffer).byteLength).toBe(PHOTO);
  });

  it('if the worker fails nobody is left waiting', async () => {
    await svc.hand('photo', 'copy');
    fake.onerror?.({ message: 'boom' });
    expect(await svc.arrived()).toBe(false);
    expect(svc.error()).toBe('boom');

    await hand('photo', 'copy');
    expect(svc.error()).toBeNull();
  });

  it('reset lets go of everything, even halfway', async () => {
    await svc.hand('photo', 'copy');
    svc.reset();
    expect(await svc.arrived()).toBe(false);
    expect(svc.paint('photo')).toBe(false);
    expect(fake.terminated).toBe(true);
    expect(await svc.hand('photo', 'copy')).toBe('failed');
  });
});
