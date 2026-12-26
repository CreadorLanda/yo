import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

/** What stands in for a package in one phone. */
type Given = Record<string, object>;
const PLACE = '__zwoWorldTest';
const NAMES: Record<string, string> = { '@zwosocial/world': 'world', '@zwosocial/games': 'games' };

/**
 * The script of a game, made ready to run once for each phone: every phone has its own copy, with its own variables, as it is
 * on phones that are apart.
 */
export async function bundled(file: string): Promise<(n: number, given: Given) => Promise<unknown>> {
  let esbuild: typeof import('esbuild');
  try {
    // Of the project, or of the command "zwo" when that is what runs the test.
    esbuild = await import('esbuild').catch(() => import(process.env.ZWO_ESBUILD ?? 'esbuild'));
  } catch {
    throw new Error('Trying a script takes esbuild: npm install --save-dev esbuild. It comes with the command "zwo" too.');
  }
  const build = async (n: number) => {
    const { outputFiles } = await esbuild.build({
      entryPoints: [path.resolve(file)],
      bundle: true,
      format: 'esm',
      platform: 'neutral',
      mainFields: ['module', 'main'],
      conditions: ['import'],
      target: 'es2022',
      write: false,
      sourcemap: 'inline',
      logLevel: 'error',
      loader: { '.json': 'json', '.css': 'empty', '.mp3': 'empty', '.ogg': 'empty', '.png': 'empty', '.webp': 'empty', '.glb': 'empty' },
      plugins: [
        {
          name: 'phones',
          setup(b) {
            b.onResolve({ filter: /^@zwosocial\/(world|games)$/ }, ({ path: name }) => ({ path: name, namespace: 'phone' }));
            b.onLoad({ filter: /.*/, namespace: 'phone' }, ({ path: name }) => {
              const here = `globalThis.${PLACE}[${n}].${NAMES[name]}`;
              const all = Object.keys((globalThis as unknown as Record<string, Given[]>)[PLACE][n][NAMES[name]]);
              return { contents: `const it = ${here};\n${all.map((k) => `export const ${k} = it.${k};`).join('\n')}`, loader: 'js' };
            });
          },
        },
      ],
    });
    return outputFiles[0].text;
  };
  const place = globalThis as unknown as Record<string, Given[]>;
  place[PLACE] ??= [];
  const folder = mkdtempSync(path.join(tmpdir(), 'zwo-world-'));
  process.once('exit', () => rmSync(folder, { recursive: true, force: true }));
  return async (_, given) => {
    const n = place[PLACE].push(given) - 1;
    const to = path.join(folder, `phone${n}.mjs`);
    writeFileSync(to, await build(n));
    return import(pathToFileURL(to).href);
  };
}
