import { FINE, openBox, THREW, TOO_DEEP, type Box } from '@/data/mods/engine/box';
import type { EngineEnd } from '@/data/mods/engine/engine';

/**
 * A box in a worker, which is what a thread is in a browser. The page keeps the
 * time and throws the whole worker away when something takes too long
 * (web-engine.ts). sdk/mod/build.mjs makes one file of this.
 */
export type ToWorker =
  | { do: 'load'; engine: WebAssembly.Module; runtime: string; name: string; source: string }
  | { do: 'tell'; text: string }
  | { do: 'frame'; view: number; time: number; id: number }
  | { do: 'wake' };

export type FromWorker =
  | { say: string }
  | { failed: string }
  | { later: number }
  /** A turn is over: what it held then, and what it drew, for the frame that asked. */
  | { done: true; held: number; ended: number; id?: number; drawn?: ArrayBuffer | null }
  | { over: EngineEnd; detail: string };

type Scope = { onmessage: ((e: { data: ToWorker }) => void) | null; postMessage(m: FromWorker, move?: Transferable[]): void };

export function listen(scope: Scope): void {
  let box: Box | null = null;
  let last = '';
  const post = (m: FromWorker, move?: Transferable[]) => scope.postMessage(m, move);
  scope.onmessage = ({ data: m }) => {
    let ended = FINE;
    let drawn: ArrayBuffer | null = null;
    if (m.do === 'load') {
      try {
        box = openBox(m.engine, { say: (say) => post({ say }), failed: (failed) => post({ failed: (last = failed) }), later: (later) => post({ later }) });
      } catch {
        return post({ over: 'broken', detail: '' });
      }
      ended = box.run('zwo', m.runtime, false) || box.run(m.name, m.source, true);
      if (ended === THREW) return post({ over: 'load', detail: last });
      if (ended === FINE) box.shut();
    } else if (!box) return;
    else if (m.do === 'tell') ended = box.tell(m.text);
    else if (m.do === 'wake') ended = box.wake();
    else ({ ended, drawn } = box.frame(m.view, m.time));
    if (ended > THREW) return post({ over: ended === TOO_DEEP ? 'depth' : 'broken', detail: '' });
    post({ done: true, held: box!.held(), ended, ...(m.do === 'frame' ? { id: m.id, drawn } : {}) }, drawn ? [drawn] : []);
  };
}
