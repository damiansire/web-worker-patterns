/** Something asked of the worker, and where it is. */
export interface PendingRequest {
  id: number;
  urgent: boolean;
  /** Main still has it, it is in the line of the worker, or it was answered. */
  at: 'main' | 'worker' | 'done';
}

export function lineOf(length: number): PendingRequest[] {
  return Array.from({ length }, (_, i) => ({ id: i + 1, urgent: false, at: 'main' }));
}

/** An urgent one goes ahead of what main still has. What was sent cannot be put in another order. */
export function addUrgent(line: readonly PendingRequest[]): PendingRequest[] {
  const sent = line.filter(({ at }) => at !== 'main').length;
  const urgent: PendingRequest = { id: line.length + 1, urgent: true, at: 'main' };
  return [...line.slice(0, sent), urgent, ...line.slice(sent)];
}

/** Main sends the first ones it has, until the worker has `room` of them without an answer. */
export function sendUpTo(line: readonly PendingRequest[], room: number): PendingRequest[] {
  let free = room - line.filter(({ at }) => at === 'worker').length;
  return line.map((one) => (one.at === 'main' && free-- > 0 ? { ...one, at: 'worker' } : one));
}

/** A worker answers in the order it was asked: the first one it has is done. */
export function answerFirst(line: readonly PendingRequest[]): PendingRequest[] {
  const first = line.findIndex(({ at }) => at === 'worker');
  return line.map((one, i) => (i === first ? { ...one, at: 'done' } : one));
}
