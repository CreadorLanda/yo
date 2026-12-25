import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parentPort, workerData } from 'node:worker_threads';
import type { Kind } from './types.ts';

/**
 * The check of the server, compiled to WebAssembly (server/cmd/creations-wasm),
 * on a thread of its own: a large game takes it a second, and meanwhile the
 * phones of the Studio have to go on.
 */
type Given = { path: string; size: number; sha256: string; from?: string; data?: Uint8Array };
export type Asked = { id: number; what: 'check'; kind: Kind | null; files: Given[] } | { id: number; what: 'formats' };

declare const zwoCheck: (kind: Kind | null, files: { path: string; size: number; sha256: string; read(): Uint8Array }[]) => string;
declare const zwoFormats: () => string;
declare const Go: new () => { importObject: object; run(instance: object): Promise<void> };
declare const WebAssembly: { instantiate(bytes: Uint8Array, given: object): Promise<{ instance: object }> };

const { vendor } = workerData as { vendor: string };
await import(pathToFileURL(path.join(vendor, 'wasm_exec.js')).href);
const go = new Go();
const { instance } = await WebAssembly.instantiate(readFileSync(path.join(vendor, 'check.wasm')), go.importObject);
void go.run(instance);

const run = (asked: Asked): string => {
  if (asked.what === 'formats') return zwoFormats();
  return zwoCheck(
    asked.kind,
    asked.files.map((f) => ({ path: f.path, size: f.size, sha256: f.sha256, read: () => new Uint8Array(f.from ? readFileSync(f.from) : f.data!) })),
  );
};
parentPort!.on('message', (asked: Asked) => {
  let answer: unknown;
  try {
    answer = JSON.parse(run(asked));
  } catch (e) {
    answer = { error: (e as Error).message };
  }
  parentPort!.postMessage({ id: asked.id, answer });
});
