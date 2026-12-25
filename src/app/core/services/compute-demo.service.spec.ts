import { TestBed } from '@angular/core/testing';
import { Worker as NodeWorker } from 'node:worker_threads';
import { ComputeDemoService } from './compute-demo.service';
import { WorkerExample } from '../domain/examples/example.model';
import { countPrimesUpTo } from '../domain/workers/primes.worker.logic';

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
  /** Answers, and lets whoever was waiting go on. */
  async answer(): Promise<void> {
    this.onmessage?.({ data: { type: 'result', count: 95 } } as MessageEvent);
    await new Promise((done) => setTimeout(done));
  }
}

describe('ComputeDemoService', () => {
  let svc: ComputeDemoService;
  let fake: FakeWorker;
  let example: WorkerExample;
  let t: number;
  let frame: () => void;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    svc = TestBed.inject(ComputeDemoService);
    fake = new FakeWorker();
    t = 0;
    svc.clock = () => t;
    svc.defer = (run) => run();
    svc.everyFrame = (run) => {
      frame = run;
      return () => (frame = () => undefined);
    };
    example = {
      id: '04-offloading-computation',
      order: 4,
      category: 'optimization',
      i18nKey: 'examples.04-offloading-computation',
      demo: 'offload',
      workerFactory: () => fake as unknown as Worker,
      snippets: {},
    };
  });

  it('main starts after saying it is busy, and draws nothing meanwhile', () => {
    let compute: (() => void) | undefined;
    svc.defer = (run) => (compute = run);
    void svc.runMain(10);
    expect(svc.phase()).toBe('main');
    expect(svc.main()).toBeNull();

    compute?.();
    expect(svc.phase()).toBe('idle');
    expect(svc.main()).toEqual({ ms: 0, frames: [], count: 4 });
  });

  it('being born is measured apart, and only the first time', async () => {
    void svc.runWorker(example, 500);
    t = 45;
    await fake.answer(); // it is born
    expect(svc.birthMs()).toBe(45);
    expect(fake.posted.at(-1)).toEqual({ command: 'compute', limit: 500 });
    t = 345;
    await fake.answer();
    expect(svc.worker()?.ms).toBe(300);

    void svc.runWorker(example, 500);
    await Promise.resolve();
    expect(fake.posted).toHaveLength(3); // the job, straight away
    t = 645;
    await fake.answer();
    expect(svc.worker()?.ms).toBe(300);
    expect(svc.birthMs()).toBe(45);
  });

  it('while the worker works, each frame main draws is written down', async () => {
    void svc.runWorker(example, 500);
    await fake.answer();
    t = 16;
    frame();
    t = 33;
    frame();
    expect(svc.worker()).toEqual({ ms: 33, frames: [16, 33] });
    t = 40;
    await fake.answer();
    expect(svc.worker()).toEqual({ ms: 40, frames: [16, 33], count: 95 });
    expect(svc.phase()).toBe('idle');
  });

  it('if the worker fails, nobody is left waiting', async () => {
    const run = svc.runWorker(example, 500);
    fake.onerror?.({ message: 'boom' });
    await run;
    expect(svc.error()).toBe('boom');
    expect(svc.phase()).toBe('idle');
    expect(svc.worker()).toBeNull();
    expect(fake.terminated).toBe(true);
  });

  it('leaving halfway ends the worker and forgets the job', async () => {
    const run = svc.runWorker(example, 500);
    await fake.answer();
    svc.reset();
    await run;
    expect(fake.terminated).toBe(true);
    expect([svc.phase(), svc.worker(), svc.birthMs()]).toEqual(['idle', null, null]);
  });
});

/**
 * Medición REAL (no el reloj inyectado de arriba, sin worker mockeado): la
 * afirmación del ejemplo 04 es "en el main la UI se congela, en un worker
 * sigue fluida". Antes eso era sólo un claim visual; acá queda versionado como
 * un número concreto: contamos ticks de un `setInterval` MIENTRAS corre el
 * mismo cómputo (`countPrimesUpTo`, la función real del worker), primero
 * bloqueando el hilo y después en un hilo de SO real. jsdom no tiene `Worker`
 * del DOM, así que usamos `node:worker_threads` (mismo motivo que
 * `worker-real-concurrency.spec.ts`): lo que hace falta probar es que el
 * event loop del "main" queda libre, y eso es independiente de si el hilo
 * secundario es un `Worker` de DOM o un hilo de `worker_threads`.
 */
describe('ComputeDemoService, medición real: hilo principal bloqueado vs worker libre', () => {
  it('en el main, contar primos BLOQUEA: cero ticks del event loop corren durante el cómputo', () => {
    let ticks = 0;
    const tick = setInterval(() => ticks++, 1);
    try {
      const t0 = performance.now();
      const count = countPrimesUpTo(200000); // mismo cómputo que corre el worker real
      const ms = performance.now() - t0;

      expect(count).toBeGreaterThan(0);
      expect(ms).toBeGreaterThan(0); // tiempo real medido, no inyectado
      // el bloqueo real: ningún timer pudo disparar mientras el main calculaba.
      expect(ticks).toBe(0);
    } finally {
      clearInterval(tick);
    }
  });

  it(
    'en un worker real, el main queda libre: los ticks del event loop siguen ' +
      'corriendo mientras el worker cuenta primos',
    async () => {
      const worker = new NodeWorker(
        `
          const { parentPort } = require('node:worker_threads');
          const countPrimesUpTo = ${countPrimesUpTo.toString()};
          parentPort.on('message', (msg) => {
            parentPort.postMessage(countPrimesUpTo(msg.limit));
          });
        `,
        { eval: true },
      );

      let ticks = 0;
      const tick = setInterval(() => ticks++, 1);
      try {
        const t0 = performance.now();
        const count = await new Promise<number>((resolve, reject) => {
          worker.on('message', (raw) => resolve(raw as number));
          worker.on('error', reject);
          worker.postMessage({ limit: 300000 });
        });
        const ms = performance.now() - t0;

        expect(count).toBeGreaterThan(0);
        expect(ms).toBeGreaterThan(0); // tiempo real medido
        // el main quedó libre: el event loop siguió tickeando MIENTRAS calculaba.
        expect(ticks).toBeGreaterThan(0);
      } finally {
        clearInterval(tick);
        await worker.terminate();
      }
    },
    10000,
  );
});
