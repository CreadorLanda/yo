import type { Plugin } from 'esbuild';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { DIST } from './places.ts';

/**
 * The SDKs that the command line brings with it. A game that was just made runs
 * without waiting for anything to be downloaded, and one whose `node_modules`
 * was thrown away still builds. What the project has installed always wins.
 */
export const CARRIED = ['@zwosocial/games', '@zwosocial/mod', '@zwosocial/world'] as const;
const folderOf = (name: string) => path.join(DIST, 'packages', name.split('/')[1]);
export const isCarried = (name: string): boolean => existsSync(path.join(folderOf(name), 'package.json'));
export const carriedFolder = folderOf;

type Exports = string | { [key: string]: Exports };
/** What a package answers with for `sub`, for whoever imports it in a browser. */
function answer(exports: Exports | undefined, sub: string): string | null {
  const pick = (it: Exports | undefined): string | null => {
    if (typeof it === 'string') return it;
    return it ? (pick(it.browser) ?? pick(it.import) ?? pick(it.default)) : null;
  };
  if (typeof exports === 'string') return sub === '.' ? exports : null;
  if (!exports) return null;
  return Object.keys(exports).some((k) => k.startsWith('.')) ? pick(exports[sub]) : sub === '.' ? pick(exports) : null;
}

export const carriedModule: Plugin = {
  name: 'zwo-carried',
  setup(build) {
    build.onResolve({ filter: /^@zwosocial\/(games|mod|world)(\/|$)/ }, async (args) => {
      if (args.pluginData === 'asked') return null;
      const own = await build.resolve(args.path, { importer: args.importer, kind: args.kind, resolveDir: args.resolveDir, pluginData: 'asked' });
      if (!own.errors.length) return own;
      const [, scope, sub] = /^(@zwosocial\/[^/]+)(?:\/(.+))?$/.exec(args.path)!;
      const file = path.join(folderOf(scope), 'package.json');
      if (!existsSync(file)) return own;
      const main = answer((JSON.parse(readFileSync(file, 'utf8')) as { exports?: Exports }).exports, sub ? `./${sub}` : '.');
      return main ? { path: path.join(folderOf(scope), main) } : own;
    });
  },
};
