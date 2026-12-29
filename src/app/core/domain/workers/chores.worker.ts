/// <reference lib="webworker" />
import {
  ChoreOrder,
  ChoreReport,
  firstOnes,
  shrinkPhoto,
  sortFor,
  Strip,
} from './chores.worker.logic';

/**
 * The worker of "Seis cajas", and of the list to sort in "La fila de main". One job at a time: what
 * arrives while he is busy waits its turn. The photo he paints himself, on a canvas the page handed
 * over, so it goes on appearing even while main is busy with something else.
 */
const report = (message: ChoreReport, transfer: Transferable[] = []) =>
  postMessage(message, transfer);

/** Lets go of the thread for a moment: what was painted gets to the screen. */
const breathe = () => new Promise<void>((done) => setTimeout(done));

// It isn't there: a worker has no page. Declared so that the line below can be tried for real.
declare const document: { querySelector(selector: string): unknown };

async function work(order: ChoreOrder): Promise<void> {
  const { id } = order;
  const start = performance.now();
  const done = (extra: { total?: number; first?: string[]; painted?: Strip[] } = {}) =>
    report(
      { id, type: 'done', ms: performance.now() - start, ...extra },
      extra.painted?.map(({ rows }) => rows.buffer),
    );

  switch (order.type) {
    case 'photo': {
      const { job, canvas } = order;
      const ctx = canvas?.getContext('2d');
      const painted: Strip[] = [];
      for (const { from, rows } of shrinkPhoto(job)) {
        if (ctx) {
          ctx.putImageData(new ImageData(rows, job.width), 0, from);
          painted.push({ from, rows });
        } else report({ id, type: 'rows', from, rows }, [rows.buffer]);
        await breathe();
      }
      return done({ painted });
    }
    case 'sort':
      return done({ first: firstOnes(sortFor(order.ms), 3) });
    case 'sum':
      return done({ total: order.numbers.reduce((sum, n) => sum + n, 0) });
    case 'page':
      try {
        document.querySelector('button');
      } catch (error) {
        report({ id, type: 'no-page', reason: (error as Error).message });
      }
  }
}

let queue = Promise.resolve();
addEventListener('message', ({ data }: MessageEvent<ChoreOrder>) => {
  queue = queue.then(() => work(data));
});
