import { readFileSync } from 'node:fs';
import { parentPort, workerData } from 'node:worker_threads';
import { startRules } from './closed.ts';
import type { Kind } from './types.ts';

/**
 * The check of the server, compiled to WebAssembly (server/cmd/creations-wasm),
 * on a thread of its own: a large game takes it a second, and meanwhile the
 * phones of the Studio have to go on.
 */
type Given = { path: string; size: number; sha256: string; from?: string; data?: Uint8Array };
type How = { team?: boolean; public?: boolean };
export type Asked = { id: number; what: 'check'; kind: Kind | null; files: Given[]; how: How } | { id: number; what: 'formats' };

declare const zwoCheck: (kind: Kind | null, files: { path: string; size: number; sha256: string; read(): Uint8Array }[], how: How) => string;
declare const zwoFormats: () => string;

await startRules((workerData as { vendor: string }).vendor);

const run = (asked: Asked): string => {
  if (asked.what === 'formats') return zwoFormats();
  return zwoCheck(
    asked.kind,
    asked.files.map((f) => ({ path: f.path, size: f.size, sha256: f.sha256, read: () => new Uint8Array(f.from ? readFileSync(f.from) : f.data!) })),
    asked.how,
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
