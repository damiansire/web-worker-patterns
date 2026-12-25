import { WorkerLike } from '../../../../core/domain/workers/worker-like';
import type { Job } from './six.deal';
import { PageDesk, SixWorks } from './six.works';

const SUM: Job = {
  id: 1,
  kind: 'sum',
  slot: 'total',
  picture: null,
  numbers: [3, 2],
  again: false,
};
const desk = {} as PageDesk;

describe('who really works in "Seis cajas"', () => {
  it('the worker is there before the first box, and it is always the same one', async () => {
    const postMessage = vi.fn();
    const worker = { onmessage: null, onerror: null, postMessage } as unknown as WorkerLike;
    const create = vi.fn(() => worker);
    const works = new SixWorks(desk, create);
    works.start();
    const back = works.away(SUM);
    expect(create).toHaveBeenCalledTimes(1);
    expect(postMessage).toHaveBeenCalledWith({ id: 1, type: 'sum', numbers: [3, 2] }, []);
    expect(works.busy).toBe(true);
    worker.onmessage?.({ data: { id: 1, type: 'done', ms: 0, total: 5 } } as MessageEvent);
    expect((await back).total).toBe(5);
    expect(works.busy).toBe(false);
  });

  it('in a browser without workers the round starts all the same, and his boxes come back', async () => {
    const works = new SixWorks(desk, () => {
      throw new ReferenceError('Worker is not defined');
    });
    expect(works.start()).toBeNull();
    await expect(works.away(SUM)).rejects.toThrow('worker');
    expect(works.busy).toBe(false);
  });
});
