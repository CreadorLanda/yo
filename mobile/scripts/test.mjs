/**
 * Run the tests, each file in a process of its own: `bun scripts/test.mjs`.
 *
 * `bun test` runs every file in one process, where a module replaced by one file
 * stays replaced in the next. Whether the suite passed then depended on the order
 * the disk lists the files in, which is not the same here and in CI.
 *
 * Names given on the command line choose the files: `bun scripts/test.mjs live play`.
 *
 * Not an entry in package.json: its scripts are part of the native fingerprint,
 * and adding one would keep updates from reaching the builds already out.
 */
import { execFile } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';

const wanted = process.argv.slice(2);
const files = readdirSync('__tests__', { recursive: true })
  .map(String)
  .filter((f) => /\.test\.tsx?$/.test(f) && (!wanted.length || wanted.some((w) => f.includes(w))))
  .sort();
if (!files.length) {
  console.error('No test file matches.');
  process.exit(1);
}

const failed = [];
let passed = 0;

const run = (file) =>
  new Promise((done) => {
    // Some tell thousands of stories by chance, and a busy computer is slow: only what never ends is stopped.
    execFile('bun', ['test', '--timeout', '60000', `./__tests__/${file}`], { timeout: 240_000, maxBuffer: 1 << 26 }, (error, out, err) => {
      passed += Number(/^\s*(\d+) pass$/m.exec(out + err)?.[1] ?? 0);
      if (error) {
        failed.push(file);
        console.error(`\n── ${file}\n${out}${err}`);
      }
      done();
    });
  });

const queue = [...files];
await Promise.all(
  Array.from({ length: Math.min(8, availableParallelism()) }, async () => {
    for (let f = queue.shift(); f; f = queue.shift()) await run(f);
  }),
);

console.log(`${passed} tests passed in ${files.length} files.`);
if (failed.length) {
  console.error(`Failed: ${failed.join(', ')}`);
  process.exit(1);
}
