import { TestBed } from '@angular/core/testing';
import { MessageExchangeService } from './message-exchange.service';
import { WorkerExample } from '../domain/examples/example.model';

class FakeWorker {
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  posted: unknown[] = [];
  terminated = false;
  postMessage(message: unknown): void {
    this.posted.push(message);
  }
  terminate(): void {
    this.terminated = true;
  }
  reply(data: unknown): void {
    this.onmessage?.({ data } as MessageEvent);
  }
  fail(message: string): void {
    this.onerror?.({ message });
  }
}

describe('MessageExchangeService', () => {
  let svc: MessageExchangeService;
  let fake: FakeWorker;
  let example: WorkerExample;
  let t: number;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    svc = TestBed.inject(MessageExchangeService);
    fake = new FakeWorker();
    t = 0;
    svc.clock = () => t;
    example = {
      id: '03-basic-communication',
      order: 3,
      category: 'communication',
      i18nKey: 'examples.03-basic-communication',
      demo: 'message-exchange',
      workerFactory: () => fake as unknown as Worker,
      snippets: {},
    };
  });

  it('posts the text to the worker and waits for its answer', () => {
    svc.open(example);
    void svc.send('  hola ');

    expect(fake.posted[0]).toEqual({ id: 0, text: 'hola' });
    expect(svc.pending()).toBe(true);
  });

  it('the answer comes with the (sub-ms) round-trip time, kept to 2 decimals', async () => {
    svc.open(example);
    t = 100;
    const answer = svc.send('hola');
    // El round-trip real de postMessage es sub-milisegundo (el worker responde ya);
    // verificamos que se preserva con 2 decimales, no que se redondee a 0.
    t = 100.27;
    fake.reply({ id: 0, text: 'HOLA', length: 4 });

    expect(await answer).toEqual({ text: 'HOLA', roundTripMs: 0.27 });
    expect(svc.pending()).toBe(false);
  });

  it('nothing goes out if it is empty, or if there is one on its way', async () => {
    svc.open(example);
    expect(await svc.send('   ')).toBeNull();
    void svc.send('uno');
    expect(await svc.send('dos')).toBeNull();
    expect(fake.posted).toHaveLength(1);
  });

  it('un fallo del worker (onerror) libera pending y registra el error', async () => {
    svc.open(example);
    const answer = svc.send('hola');
    expect(svc.pending()).toBe(true);

    fake.fail('boom');

    expect(await answer).toBeNull();
    expect(svc.pending()).toBe(false);
    expect(svc.error()).toBe('boom');
  });

  it('if its file did not load, opening it again before sending is enough to go on', async () => {
    svc.open(example);
    fake.fail('');
    expect(svc.error()).toContain('no se pudo cargar');
    expect(await svc.send('hola')).toBeNull();

    svc.open(example);
    const answer = svc.send('hola');
    expect(svc.error()).toBeNull();
    fake.reply({ id: 0, text: 'HOLA' });
    expect((await answer)?.text).toBe('HOLA');
  });

  it('reset() ends the worker, and nobody is left waiting', async () => {
    svc.open(example);
    const answer = svc.send('hola');
    svc.reset();
    expect(await answer).toBeNull();
    expect(fake.terminated).toBe(true);
  });
});
