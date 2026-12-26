/**
 * Makes the physics of a world out of `physics/src/lib.rs`: Rapier with only what a world asks of it, compiled to
 * WebAssembly, made small, and written as text in `src/physics/bytes.ts`, so that a game brings it with one import and
 * nothing has to be copied beside its page.
 *
 *   node physics/build.mjs           writes it
 *   node physics/build.mjs --check   fails if what is in the repository is not what comes out of the source
 *
 * It takes a Rust with the target wasm32-unknown-unknown (`rust-toolchain.toml` says which one). Whoever only works on the
 * kit never needs it.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { deflateRawSync } from 'node:zlib';

const here = import.meta.dirname;
const to = path.join(here, '../src/physics/bytes.ts');
const WHAT = ['bulk-memory', 'nontrapping-float-to-int', 'sign-ext', 'mutable-globals', 'reference-types', 'multivalue'];

const out = mkdtempSync(path.join(tmpdir(), 'zwo-physics-'));
try {
  execFileSync('cargo', ['build', '--release', '--locked', '--target', 'wasm32-unknown-unknown', '--target-dir', out], {
    cwd: here,
    stdio: ['ignore', 'inherit', 'inherit'],
    // Where the sources are on this computer must not be in what comes out.
    env: { ...process.env, RUSTFLAGS: `--remap-path-prefix=${here}=zwo --remap-path-prefix=${process.env.CARGO_HOME ?? path.join(process.env.HOME ?? '', '.cargo')}=cargo` },
  });
  const [raw, small] = [path.join(out, 'wasm32-unknown-unknown/release/zwo_physics.wasm'), path.join(out, 'small.wasm')];
  const opt = path.join(here, '../node_modules/binaryen/bin/wasm-opt');
  execFileSync(process.execPath, [opt, raw, '-Os', '--converge', '--strip-debug', '--strip-producers', ...WHAT.map((w) => `--enable-${w}`), '-o', small], { stdio: 'inherit' });
  const bytes = readFileSync(small);
  const packed = deflateRawSync(bytes, { level: 9 });
  const text = `// Made by physics/build.mjs out of physics/src/lib.rs. Rapier is by Dimforge, under the Apache License 2.0 (physics/NOTICE).
/** How many bytes come out of it. */
export const SIZE = ${bytes.length};
/** The WebAssembly of the physics: deflated, in base64. */
export const BYTES =
  '${packed.toString('base64')}';
`;
  if (process.argv.includes('--check')) {
    if (readFileSync(to, 'utf8') !== text) {
      console.error('src/physics/bytes.ts is not what comes out of physics/src/lib.rs. Run "node physics/build.mjs" and commit what it writes.');
      process.exit(1);
    }
  } else writeFileSync(to, text);
  console.log(`physics: ${(bytes.length / 1024).toFixed(0)} KB, and ${(packed.length / 1024).toFixed(0)} KB to download`);
} finally {
  rmSync(out, { recursive: true, force: true });
}
