/**
 * What the SharedWorker of lesson 08 keeps: one number for every tab, and who is connected.
 * Pure, so the drawn version (a browser without SharedWorker) follows the very same rules.
 */
export interface TabsState {
  /** The number everybody sees. It is here and nowhere else. */
  count: number;
  /** The tabs connected right now, each with its number. */
  tabs: readonly number[];
  /** Which one added last. */
  lastBy: number | null;
}

/** What each tab hears, every time something changes: everything, and which one it is. */
export interface TabNews extends TabsState {
  you: number;
}

export const NO_TABS: TabsState = { count: 0, tabs: [], lastBy: null };

/** Somebody new: it goes at the end of the list and finds the number that was already there. */
export function connectTab(state: TabsState): TabsState {
  return { ...state, tabs: [...state.tabs, Math.max(0, ...state.tabs) + 1] };
}

export function addFrom(state: TabsState, tab: number): TabsState {
  return state.tabs.includes(tab) ? { ...state, count: state.count + 1, lastBy: tab } : state;
}

export function leaveTab(state: TabsState, tab: number): TabsState {
  return { ...state, tabs: state.tabs.filter((t) => t !== tab) };
}

/** The point of the lesson: the number changed while there was more than one tab to see it. */
export function changedForAll(before: TabNews | null, now: TabNews): boolean {
  return !!before && now.count > before.count && now.tabs.length > 1;
}
