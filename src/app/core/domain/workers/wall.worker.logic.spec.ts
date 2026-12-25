import { Worker } from 'node:worker_threads';
import { paintHalf, readWall, WALL_BYTES } from './wall.worker.logic';

const newWall = () => new Int32Array(new SharedArrayBuffer(WALL_BYTES));
const missing = (wall: Int32Array) => readWall(wall).filter((hands) => !hands.length).length;

/** Two painters whose steps are told one by one: '1' or '2' is who moves. */
function steps(turns: boolean, order: string): Int32Array {
  const wall = newWall();
  const painters = [paintHalf(wall, 0, turns), paintHalf(wall, 1, turns)];
  for (const who of order) painters[Number(who) - 1].next();
  return wall;
}
const seen = (wall: Int32Array) =>
  readWall(wall)
    .slice(0, 4)
    .map((hands) => hands.map(({ painter, done }) => `${painter}${done ? '' : '?'}`).join('+'));

describe('two painters and one wall', () => {
  it('without turns both look before anybody writes it down: they choose the same brick', () => {
    expect(seen(steps(false, '12'))).toEqual(['1?+2?', '', '', '']);
  });

  it('both paint it and both write it down: the one after that is left out', () => {
    expect(seen(steps(false, '12' + '12' + '1'))).toEqual(['1+2', '', '1?', '']);
  });

  it('if the other one looks later, nothing happens: that is why it is hard to find', () => {
    expect(seen(steps(false, '11' + '2'))).toEqual(['1', '2?', '', '']);
  });

  it('with turns each one takes its own number, however mixed they go', () => {
    expect(seen(steps(true, '12' + '12' + '1'))).toEqual(['1', '2', '1?', '']);
    const wall = steps(true, '12'.repeat(40) + '1'.repeat(40) + '2'.repeat(40));
    expect(missing(wall)).toBe(0);
    expect(readWall(wall).every((hands) => hands.length === 1)).toBe(true);
  });
});

/** A thread of the system for each painter, that runs this very file and sleeps for real. */
const PAINTER = `
  process.emitWarning = () => {}; // about reading TypeScript as it is
  const { parentPort, workerData } = require('node:worker_threads');
  const { pathToFileURL } = require('node:url');
  const { wall, painter, turns } = workerData;
  import(pathToFileURL('src/app/core/domain/workers/wall.worker.logic.ts')).then((logic) => {
    for (const share of logic.paintHalf(wall, painter, turns)) {
      logic.sleep(wall, logic.someTime(6, share));
    }
    parentPort.postMessage('done');
  });
`;
async function paintForReal(turns: boolean): Promise<Int32Array> {
  const wall = newWall();
  const painters = [0, 1].map(
    (painter) => new Worker(PAINTER, { eval: true, workerData: { wall, painter, turns } }),
  );
  try {
    await Promise.all(
      painters.map(
        (worker) =>
          new Promise<unknown>((done, failed) => worker.on('message', done).on('error', failed)),
      ),
    );
  } finally {
    await Promise.all(painters.map((worker) => worker.terminate()));
  }
  return wall;
}

describe('the same wall with two real threads', () => {
  it('with turns no brick is ever left out nor painted twice', async () => {
    for (let i = 0; i < 3; i++) {
      const hands = readWall(await paintForReal(true));
      expect(hands.every((who) => who.length === 1)).toBe(true);
    }
  }, 20_000);

  it('without turns some are: as many as were painted twice', async () => {
    const left: number[] = [];
    for (let i = 0; i < 3; i++) {
      const wall = await paintForReal(false);
      left.push(missing(wall));
      expect(readWall(wall).filter((who) => who.length === 2)).toHaveLength(left[i]);
    }
    expect(Math.max(...left)).toBeGreaterThan(0);
  }, 20_000);
});
