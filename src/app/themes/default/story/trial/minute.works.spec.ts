import { WorkerLike } from '../../../../core/domain/workers/worker-like';
import { MinuteWorks } from './minute.works';

function fakeWorker() {
  return {
    onmessage: null,
    onerror: null,
    postMessage: vi.fn(),
    terminate: vi.fn(),
  } as unknown as WorkerLike & Record<'postMessage' | 'terminate', ReturnType<typeof vi.fn>>;
}

describe('un minuto: quién trabaja de verdad', () => {
  it('la mano violeta es un worker: se le manda la cuenta y vuelve el total', async () => {
    const worker = fakeWorker();
    const counted = new MinuteWorks(() => worker).count();
    expect(worker.postMessage).toHaveBeenCalledWith(expect.objectContaining({ type: 'primes' }));
    worker.onmessage?.({ data: { id: 1, type: 'done', ms: 3800, total: 412034 } } as MessageEvent);
    expect(await counted).toBe(412034);
    expect(worker.terminate).toHaveBeenCalled();
  });

  it('si no arranca, avisa: la cuenta la tiene que hacer otro', async () => {
    const worker = fakeWorker();
    const counted = new MinuteWorks(() => worker).count();
    worker.onerror?.({} as ErrorEvent);
    await expect(counted).rejects.toThrow('worker');
  });

  it('al irse, no queda ningún worker contando', () => {
    const worker = fakeWorker();
    const works = new MinuteWorks(() => worker);
    void works.count();
    works.destroy();
    expect(worker.terminate).toHaveBeenCalled();
  });
});
