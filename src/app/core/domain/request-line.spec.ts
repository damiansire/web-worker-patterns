import { addUrgent, answerFirst, lineOf, PendingRequest, sendUpTo } from './request-line';

/** The line at a glance: m, main has it; w, the worker has it; -, answered; U, the urgent one. */
const seen = (line: readonly PendingRequest[]) =>
  line.map(({ at, urgent }) => (urgent ? 'U' : { main: 'm', worker: 'w', done: '-' }[at])).join('');

describe('the line of requests', () => {
  it('main sends until the worker has as many as fit, and no more', () => {
    const line = sendUpTo(lineOf(6), 3);
    expect(seen(line)).toBe('wwwmmm');
    expect(seen(sendUpTo(line, 3))).toBe('wwwmmm');
    expect(seen(sendUpTo(lineOf(6), Infinity))).toBe('wwwwww');
  });

  it('they are answered in order, and each answer makes room for another', () => {
    const line = answerFirst(sendUpTo(lineOf(6), 3));
    expect(seen(line)).toBe('-wwmmm');
    expect(seen(sendUpTo(line, 3))).toBe('-wwwmm');
  });

  it('an urgent one goes ahead of what main still has', () => {
    expect(seen(addUrgent(sendUpTo(lineOf(6), 3)))).toBe('wwwUmmm');
  });

  it('if everything was sent there is nothing to go ahead of: it goes last', () => {
    expect(seen(addUrgent(sendUpTo(lineOf(6), Infinity)))).toBe('wwwwwwU');
  });
});
