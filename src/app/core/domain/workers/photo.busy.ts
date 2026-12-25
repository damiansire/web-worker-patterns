import { fixPhoto } from './photo.worker.logic';

/**
 * Fixes an old photo for that long, the same on any device, and keeps nothing of it: for when what
 * matters is that a thread is busy (lessons 05, 06 and 14). It is a small one, to stop on time.
 */
export function busyWithAPhoto(ms: number, now?: () => number): void {
  for (const _ of fixPhoto({ picture: 'beach', step: 5, strips: 1, ms }, now));
}
