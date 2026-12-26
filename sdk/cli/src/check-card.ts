import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { CanvasKit, CanvasKitInitOptions } from 'canvaskit-wasm';
import { checkFilter } from '@/data/lens/check';
import type { Report } from './types.ts';

/**
 * What only a graphics card can say of a filter, and the server has none: whether
 * its shaders compile, whether they and the recipe agree, and how much they ask of
 * a phone. It is the check that the app itself makes before it draws one.
 */
let skia: Promise<CanvasKit> | null = null;
function open(folder: string): Promise<CanvasKit> {
  skia ??= (createRequire(import.meta.url)(path.join(folder, 'canvaskit.cjs')) as (how: CanvasKitInitOptions) => Promise<CanvasKit>)({
    locateFile: (file) => path.join(folder, file),
  });
  return skia;
}

/** `folder`: where Skia is (studio/lens/build.mjs). Adds to the report what the server cannot see. */
export async function onCard(report: Report, read: (path: string) => Uint8Array | null, folder: string): Promise<Report> {
  const recipe = report.manifest?.filter;
  // What is wrong with the recipe was said already, by the server, and in the same words.
  if (report.kind !== 'filter' || typeof recipe !== 'string' || report.findings.some((f) => f.rule === 'filter.shape' && f.level === 'error')) return report;
  if (!existsSync(path.join(folder, 'canvaskit.wasm'))) return report;
  const ck = await open(folder);
  const text = (name: string) => {
    const bytes = read(name);
    return bytes && Buffer.from(bytes).toString('utf8');
  };
  const { findings } = checkFilter({
    recipe,
    files: { has: (name) => read(name) !== null, text },
    compile: (sksl) => {
      let said: string | null = null;
      const effect = ck.RuntimeEffect.Make(sksl, (e) => {
        said = e;
      });
      effect?.delete();
      return effect ? null : (said ?? '?');
    },
  });
  const has = new Set(report.findings.map((f) => `${f.rule} ${f.path}`));
  return { ...report, findings: [...report.findings, ...findings.filter((f) => !has.has(`${f.rule} ${f.path}`))] };
}
