/** What the server says of a package, said by the server's own code: `zwo check` runs the same (server/cmd/creations-wasm). */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const command = path.join(import.meta.dirname, '../../../../server/cmd/creations-wasm/build.sh');
let ready;

async function start() {
  const to = mkdtempSync(path.join(tmpdir(), 'zwo-check-'));
  execFileSync('sh', [command, to], { stdio: ['ignore', 'ignore', 'inherit'] });
  await import(path.join(to, 'wasm_exec.js'));
  const go = new globalThis.Go();
  const { instance } = await WebAssembly.instantiate(readFileSync(path.join(to, 'check.wasm')), go.importObject);
  rmSync(to, { recursive: true, force: true });
  void go.run(instance);
}

/** The findings about these files, by their path in the package. */
export async function check(files) {
  await (ready ??= start());
  const all = Object.entries(files).map(([name, body]) => ({ path: name, size: body.length, read: () => new Uint8Array(body) }));
  const report = JSON.parse(globalThis.zwoCheck('game', all));
  if (report.error) throw new Error(report.error);
  return report.findings;
}
