import type { Engine, EngineEars, EngineScript } from '@/data/mods/engine/engine';
import { makeModEngine } from '@/modules/zwo-engine';

let known: boolean | undefined;
/** False in a build from before the mods. */
export const canRunMods = (): boolean => (known ??= makeModEngine() !== null);

export function startEngine(script: EngineScript, ears: EngineEars): Engine {
  const engine = makeModEngine();
  if (!engine) {
    ears.ended('broken', '');
    return { tell: () => {}, frame: async () => new ArrayBuffer(0), stop: () => {}, held: () => 0, busy: () => 0 };
  }
  engine.start(script.runtime, script.name, script.source, ears.say, ears.failed, ears.ended);
  return {
    tell: (text) => engine.tell(text),
    frame: (view, time) => engine.frame(view, time),
    stop: () => engine.stop(),
    held: () => engine.held,
    busy: () => engine.busy,
  };
}
