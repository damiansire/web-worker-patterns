/// <reference lib="webworker" />

import { addFrom, connectTab, leaveTab, NO_TABS, TabNews } from './shared-tabs.logic';

/**
 * The SharedWorker of lesson 08: ONE instance for every tab of the same origin. Each tab
 * that connects brings a port, its own line; the number lives here and any change is told
 * to all of them.
 *
 *   in (each port): 'add' | 'bye'
 *   out (to all):   TabNews
 */
const scope = self as unknown as SharedWorkerGlobalScope;
const ports = new Map<number, MessagePort>();
let state = NO_TABS;

function tellEverybody(): void {
  for (const [you, port] of ports) port.postMessage({ you, ...state } satisfies TabNews);
}

scope.onconnect = ({ ports: [port] }: MessageEvent) => {
  state = connectTab(state);
  const tab = state.tabs.at(-1)!;
  ports.set(tab, port);
  port.onmessage = ({ data }: MessageEvent<'add' | 'bye'>) => {
    if (data === 'add') {
      state = addFrom(state, tab);
    } else {
      state = leaveTab(state, tab);
      ports.delete(tab);
    }
    tellEverybody();
  };
  tellEverybody();
};
