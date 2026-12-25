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
  it('la mano violeta es un worker: se le manda la foto y vuelve cuando está entera', async () => {
    const worker = fakeWorker();
    let back = false;
    const fixed = new MinuteWorks(() => worker).fix('camp').then(() => (back = true));
    expect(worker.postMessage).toHaveBeenCalledWith({
      job: expect.objectContaining({ picture: 'camp' }),
      canvas: null,
    });
    worker.onmessage?.({ data: { type: 'strip', strip: {} } } as MessageEvent);
    await Promise.resolve();
    expect(back).toBe(false);
    expect(worker.terminate).not.toHaveBeenCalled();
    worker.onmessage?.({ data: { type: 'done', ms: 3800 } } as MessageEvent);
    await fixed;
    expect(worker.terminate).toHaveBeenCalled();
  });

  it('si no arranca, avisa: la foto la tiene que arreglar otro', async () => {
    const worker = fakeWorker();
    const fixed = new MinuteWorks(() => worker).fix('camp');
    worker.onerror?.({} as ErrorEvent);
    await expect(fixed).rejects.toThrow('worker');
  });

  it('al irse, no queda ningún worker trabajando', () => {
    const worker = fakeWorker();
    const works = new MinuteWorks(() => worker);
    void works.fix('camp');
    works.destroy();
    expect(worker.terminate).toHaveBeenCalled();
  });
});
