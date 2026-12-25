/**
 * Contrato neutral de actividad de hilos (dominio).
 *
 * Es la frontera entre quien produce el dato y quien lo dibuja: el contrato de UI
 * y la primitiva ThreadVisualizer de cada theme. Vive en dominio, no en un
 * servicio, para que el dominio no dependa del servicio que lo produce (evita la
 * inversión dominio-servicio).
 */

export type ThreadState = 'main' | 'worker' | 'blocked' | 'idle';

export interface ThreadSegment {
  startMs: number;
  endMs: number;
  state: ThreadState;
}

export interface ThreadLane {
  id: string; // 'main' | 'timer' | 'worker' | ...
  label: string;
  segments: ThreadSegment[];
}
