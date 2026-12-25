import { copyPile, LittleThing, LOT, lotsFor, makeLot, packPile } from './pile.worker.logic';

/** A clock that moves only when a lot is read. */
const clockThatCosts = (msPerLook: number) => {
  let t = 0;
  return () => {
    const now = t;
    t += msPerLook;
    return now;
  };
};

describe('the pile main copies for the worker', () => {
  it('makes things that are each an object of its own', () => {
    const lot = makeLot(12);
    expect(lot).toHaveLength(12);
    expect(new Set(lot).size).toBe(12);
  });

  it('sends one message with every thing in it when there is time', () => {
    const messages: unknown[] = [];
    const lots = [makeLot(10), makeLot(10), makeLot(5)];
    const copy = copyPile(
      lots,
      1000,
      (m) => messages.push(structuredClone(m)),
      () => 0,
    );

    expect(messages).toHaveLength(1);
    expect(copy.things).toBe(25);
    const arrived = messages[0] as { things: LittleThing[] }[];
    expect(arrived.map((lot) => lot.things.length)).toEqual([10, 10, 5]);
  });

  it('hands over a copy: what arrives is not what main has', () => {
    const lots = [makeLot(3)];
    let arrived: { things: LittleThing[] }[] = [];
    copyPile(
      lots,
      1000,
      (m) => (arrived = structuredClone(m) as { things: LittleThing[] }[]),
      () => 0,
    );

    expect(arrived[0].things).toEqual(lots[0]);
    expect(arrived[0].things[0]).not.toBe(lots[0][0]);
  });

  it('runs out of things once the time is over, and counts only what went through', () => {
    const lots = Array.from({ length: 10 }, () => makeLot(4));
    let arrived: { things: LittleThing[] | null }[] = [];
    // The clock is read once to start and once per lot: at 100 ms a look, 3 lots fit in 350.
    const copy = copyPile(
      lots,
      350,
      (m) => (arrived = structuredClone(m) as { things: LittleThing[] | null }[]),
      clockThatCosts(100),
    );

    expect(copy.things).toBe(12);
    expect(arrived.filter((lot) => lot.things !== null)).toHaveLength(3);
    expect(arrived).toHaveLength(10);
  });

  it('packs the whole pile in one box, in order, and the box can be given', () => {
    const box = packPile([makeLot(7), makeLot(2)]);
    expect([...box]).toEqual([0, 1, 2, 3, 4, 5, 0, 0, 1]);

    const given = structuredClone(box, { transfer: [box.buffer] });
    expect(given).toHaveLength(9);
    expect(box).toHaveLength(0);
  });

  it('loose things cannot be given, only copied', () => {
    const lots = [makeLot(3)];
    const give = () => structuredClone(lots, { transfer: [lots as unknown as Transferable] });
    expect(give).toThrow();
    expect(lots[0]).toHaveLength(3);
  });

  it('piles up less when memory may be short, and never without end', () => {
    const things = (memoryGb: number | undefined, isPhone = false) =>
      lotsFor(memoryGb, isPhone) * LOT;
    expect(things(32)).toBe(5_000_000);
    expect(things(8)).toBe(3_000_000);
    expect(things(4)).toBe(1_500_000);
    expect(things(undefined)).toBe(1_200_000);
    expect(things(12, true)).toBe(1_200_000);
    expect(things(2, true)).toBe(750_000);
    expect(things(undefined, true)).toBe(1_200_000);
  });
});
