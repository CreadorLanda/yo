import type { Engine, EngineEars, EngineScript } from '@/data/mods/engine/engine';
import { webEngine, type WorkerLike } from '@/data/mods/engine/web-engine';
import { WORKER } from '@/data/mods/gen/worker';

/** The engine of the app, which lies beside this page. */
let engine: Promise<WebAssembly.Module> | undefined;
let worker: string | undefined;
const load = () => (engine ??= fetch(new URL('engine.wasm', location.href)).then(async (r) => WebAssembly.compile(await r.arrayBuffer())));

export function start(script: EngineScript, ears: EngineEars): Engine {
  const url = (worker ??= URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' })));
  return webEngine(() => new Worker(url) as unknown as WorkerLike, load(), script, ears);
}
