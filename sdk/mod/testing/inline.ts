import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { openBox } from '@/data/mods/engine/box';
import type { Engine, EngineEars, EngineScript } from '@/data/mods/engine/engine';
import type { HostClock } from '@/data/mods/host';

const HERE = dirname(fileURLToPath(import.meta.url));

/** The engine lies beside this file in the package, and in the app in the repository. */
export function readEngine(): WebAssembly.Module {
  const at = [join(HERE, 'engine.wasm'), join(HERE, '../../../mobile/modules/zwo-engine/engine.wasm')].find(existsSync);
  if (!at) throw new Error('engine.wasm is not where it should be. Install @zwosocial/mod again.');
  return new WebAssembly.Module(readFileSync(at));
}

/** An engine with no thread of its own: every turn happens at once, and a script that never ends never ends here. */
export function inline(engine: WebAssembly.Module, script: EngineScript, ears: EngineEars, clock: HostClock): Engine {
  let over = false;
  let quiet = () => {};
  let last = '';
  const end: EngineEars['ended'] = (why, detail) => {
    if (over) return;
    over = true;
    quiet();
    ears.ended(why, detail);
  };
  // One turn at a time: what the app answers while the engine is speaking waits for it to finish.
  const turns: (() => number)[] = [];
  let going = false;
  const turn = (f: () => number) => {
    turns.push(f);
    if (going) return;
    going = true;
    for (let next = turns.shift(); next && !over; next = turns.shift()) {
      const got = next();
      if (got > 1) end(got === 3 ? 'depth' : 'broken', '');
    }
    going = false;
  };
  const box = openBox(
    engine,
    {
      say: ears.say,
      failed: (t) => ears.failed((last = t)),
      later(ms) {
        quiet();
        quiet = ms >= 0 ? clock.later(() => turn(() => box.wake()), ms) : () => {};
      },
    },
    { now: clock.now, date: clock.now },
  );
  // What the engine says comes later, as it does from a thread.
  let ready = false;
  const waiting: (() => void)[] = [];
  queueMicrotask(() => {
    const bad = box.run('zwo', script.runtime, false) || box.run(script.name, script.source, true);
    if (bad) return end('load', last);
    box.shut();
    ready = true;
    for (const f of waiting) f();
  });
  const soon = (f: () => void) => (ready ? f() : void waiting.push(f));
  return {
    tell: (text) => soon(() => turn(() => box.tell(text))),
    frame: (view, time) =>
      new Promise((done) => {
        soon(() =>
          turn(() => {
            const { ended, drawn } = box.frame(view, time);
            done(drawn ?? new ArrayBuffer(0));
            return ended;
          }),
        );
      }),
    stop: () => end('stopped', ''),
    held: () => box.held(),
    busy: () => 0,
  };
}
