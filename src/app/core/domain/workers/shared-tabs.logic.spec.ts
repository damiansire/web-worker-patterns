import { addFrom, changedForAll, connectTab, leaveTab, NO_TABS } from './shared-tabs.logic';

describe('shared-tabs.logic', () => {
  const two = connectTab(connectTab(NO_TABS));

  it('there is one number for everybody, whoever adds', () => {
    const after = addFrom(addFrom(two, 1), 2);
    expect(after).toEqual({ count: 2, tabs: [1, 2], lastBy: 2 });
  });

  it('a tab that arrives late finds the number that was already there', () => {
    const late = connectTab(addFrom(two, 1));
    expect(late.tabs).toEqual([1, 2, 3]);
    expect(late.count).toBe(1);
  });

  it('a tab that left does not add, and its number is free again', () => {
    const alone = leaveTab(two, 2);
    expect(addFrom(alone, 2)).toBe(alone);
    expect(connectTab(alone).tabs).toEqual([1, 2]);
  });

  it('it only counts as seen by all if there was somebody else and the number changed', () => {
    const before = { you: 1, ...two };
    expect(changedForAll(before, { you: 1, ...addFrom(two, 2) })).toBe(true);
    expect(changedForAll(before, { you: 1, ...connectTab(two) })).toBe(false);
    expect(changedForAll(null, before)).toBe(false);
    const alone = { you: 1, ...connectTab(NO_TABS) };
    expect(changedForAll(alone, { ...alone, count: 1 })).toBe(false);
  });
});
