import { readFileSync } from 'node:fs';
import { parentPort, workerData } from 'node:worker_threads';
import { onCard } from './check-card.ts';
import { startRules } from './closed.ts';
import type { Kind, Report } from './types.ts';

/**
 * The check of the server, compiled to WebAssembly (server/cmd/creations-wasm),
 * on a thread of its own: a large game takes it a second, and meanwhile the
 * phones of the Studio have to go on. Of a filter it also says what a graphics
 * card would (check-card.ts).
 */
type Given = { path: string; size: number; sha256: string; from?: string; data?: Uint8Array };
type How = { team?: boolean; public?: boolean };
export type Asked = { id: number; what: 'check'; kind: Kind | null; files: Given[]; how: How } | { id: number; what: 'formats' };

declare const zwoCheck: (kind: Kind | null, files: { path: string; size: number; sha256: string; read(): Uint8Array }[], how: How) => string;
declare const zwoFormats: () => string;

const { vendor, lens } = workerData as { vendor: string; lens: string };
await startRules(vendor);

const run = async (asked: Asked): Promise<unknown> => {
  if (asked.what === 'formats') return JSON.parse(zwoFormats());
  const files = asked.files.map((f) => ({ path: f.path, size: f.size, sha256: f.sha256, read: () => new Uint8Array(f.from ? readFileSync(f.from) : f.data!) }));
  const report = JSON.parse(zwoCheck(asked.kind, files, asked.how)) as Report & { error?: string };
  return report.error ? report : onCard(report, (path) => files.find((f) => f.path === path)?.read() ?? null, lens);
};
/** One at a time, in the order in which they were asked. */
let last: Promise<void> = Promise.resolve();
parentPort!.on('message', (asked: Asked) => {
  last = last.then(async () => {
    const answer = await run(asked).catch((e: Error) => ({ error: e.message }));
    parentPort!.postMessage({ id: asked.id, answer });
  });
});
