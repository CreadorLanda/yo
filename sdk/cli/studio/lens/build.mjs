/**
 * What draws a filter in the Studio and in the check: the app's own engine for a
 * browser (mobile/data/lens/run-web.ts) and Skia. It weighs as much as all the
 * rest together, so it is a bundle of its own, and only whoever makes a filter
 * ever loads it.
 */
import { cpSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const cli = path.join(import.meta.dirname, '../..');
const skia = path.dirname(createRequire(path.join(cli, 'package.json')).resolve('canvaskit-wasm/bin/canvaskit.wasm'));

/** `common`: what every bundle of this package has. */
export const lensEngine = (common, minify) => ({
  ...common,
  entryPoints: { 'lens/engine': 'studio/lens/engine.ts' },
  outdir: 'dist/studio',
  format: 'esm',
  minify,
  target: ['chrome100', 'firefox110', 'safari16'],
  // Skia looks for them only where there is no browser.
  external: ['fs', 'path'],
  tsconfigRaw: { compilerOptions: { strict: true } },
});

export function lensFiles(studio) {
  const to = path.join(studio, 'lens');
  mkdirSync(to, { recursive: true });
  cpSync(path.join(skia, 'canvaskit.wasm'), path.join(to, 'canvaskit.wasm'));
  // The check runs in Node, which takes the file as it comes.
  cpSync(path.join(skia, 'canvaskit.js'), path.join(to, 'canvaskit.cjs'));
  for (const name of ['friends', 'bay', 'table']) cpSync(path.join(cli, '../../mobile/assets/lens-samples', `${name}.jpg`), path.join(to, `${name}.jpg`));
}
