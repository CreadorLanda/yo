import { useSyncExternalStore } from 'react';

import { listConnections, type ToolkitDTO } from '@/data/api/integrations';

/** The person's connected apps (#337), shared by the list and each app's screen. */
type State = { apps: ToolkitDTO[] | null; failed: boolean };

let state: State = { apps: null, failed: false };
/** Counts what was asked, so an old answer never covers a newer change. */
let turn = 0;
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  listeners.forEach((l) => l());
}

export function useConnections(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

export async function refreshConnections(): Promise<void> {
  const mine = ++turn;
  try {
    const { toolkits } = await listConnections();
    if (mine === turn) set({ apps: toolkits, failed: false });
  } catch {
    // What was loaded before is still worth showing.
    if (mine === turn) set({ apps: state.apps, failed: state.apps === null });
  }
}

/** Put in what the server answered about one app. */
export function putApp(app: ToolkitDTO): void {
  turn += 1;
  if (state.apps) set({ apps: state.apps.map((a) => (a.slug === app.slug ? app : a)), failed: false });
}

export function resetConnections(): void {
  turn += 1;
  set({ apps: null, failed: false });
}
