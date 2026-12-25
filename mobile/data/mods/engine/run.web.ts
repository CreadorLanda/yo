import { Asset } from 'expo-asset';

import type { Engine, EngineEars, EngineScript } from '@/data/mods/engine/engine';
import { webEngine, type WorkerLike } from '@/data/mods/engine/web-engine';
import { WORKER } from '@/data/mods/gen/worker';

/** The same engine as on a phone, as the WebAssembly that it is before it becomes C. A mod has a worker to itself. */
export const canRunMods = (): boolean => typeof WebAssembly === 'object' && typeof Worker === 'function';

let engine: Promise<WebAssembly.Module> | undefined;
let worker: string | undefined;

function load(): Promise<WebAssembly.Module> {
  engine ??= (async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { uri } = Asset.fromModule(require('@/modules/zwo-engine/engine.wasm') as number);
    const got = await fetch(uri);
    if (!got.ok) throw new Error(`The engine of the mods did not come: ${got.status}`);
    return WebAssembly.compile(await got.arrayBuffer());
  })();
  // Without it now, it is asked for again the next time.
  engine.catch(() => (engine = undefined));
  return engine;
}

export function startEngine(script: EngineScript, ears: EngineEars): Engine {
  const url = (worker ??= URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' })));
  return webEngine(() => new Worker(url) as unknown as WorkerLike, load(), script, ears);
}
