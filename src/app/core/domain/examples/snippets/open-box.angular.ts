import { BOXES_WORKER } from './open-box.snippet';
import { typed } from './typed';

export const BOXES_WORKER_ANGULAR = typed('cajas.worker.js', BOXES_WORKER, {
  '(peso) {': '(peso: number) {',
});
