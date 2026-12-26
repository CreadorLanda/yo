import { spawn } from 'node:child_process';
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, symlinkSync } from 'node:fs';
import path from 'node:path';
import { CARRIED, carriedFolder, isCarried } from './carried.ts';
import { onPath } from './editor.ts';
import { HOME } from './places.ts';

export type Manager = 'npm' | 'pnpm' | 'yarn' | 'bun';

/** The one the person is using, or the one that is there. */
export function managerOf(env: NodeJS.ProcessEnv = process.env): Manager | null {
  const by = env.npm_config_user_agent?.split('/')[0] as Manager | undefined;
  const all: Manager[] = ['npm', 'bun', 'pnpm', 'yarn'];
  if (by && all.includes(by) && onPath(by, env)) return by;
  return all.find((m) => onPath(m, env)) ?? null;
}

type Pack = { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
const packOf = (folder: string): Pack => {
  const file = path.join(folder, 'package.json');
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Pack) : {};
};
const isThere = (folder: string, name: string) => existsSync(path.join(folder, 'node_modules', name, 'package.json'));

/**
 * Puts what this package brings where a project looks for it, so that the
 * editor knows the types and the first run waits for no network. Installing
 * later puts the same things in the same places.
 */
export function bringOurs(folder: string): void {
  const { dependencies, devDependencies } = packOf(folder);
  const wanted = { ...dependencies, ...devDependencies };
  const modules = path.join(folder, 'node_modules');
  for (const name of CARRIED) {
    if (!(name in wanted) || !isCarried(name) || isThere(folder, name)) continue;
    cpSync(carriedFolder(name), path.join(modules, name), { recursive: true });
  }
  if ('zwo' in wanted && !isThere(folder, 'zwo')) {
    mkdirSync(modules, { recursive: true });
    const at = path.join(modules, 'zwo');
    // Not a copy: it is ten megabytes, and it is already on this computer.
    if (!existsSync(at) && !lstatSync(at, { throwIfNoEntry: false })) symlinkSync(HOME, at, 'junction');
  }
}

/** What a project needs to run and that is not there yet. What is only for its author, like the TypeScript of the editor, can wait. */
export const missingIn = (folder: string): string[] => Object.keys(packOf(folder).dependencies ?? {}).filter((name) => !isThere(folder, name));

const HOW: Record<Manager, string[]> = {
  npm: ['install', '--no-audit', '--no-fund', '--prefer-offline', '--loglevel=error'],
  bun: ['install'],
  pnpm: ['install', '--prefer-offline'],
  yarn: ['install'],
};
/** Installs what is missing. Answers with what it said when it did not work. */
export function install(folder: string, by: Manager): Promise<string | null> {
  return new Promise((done) => {
    const child = spawn(by, HOW[by], { cwd: folder, stdio: ['ignore', 'pipe', 'pipe'], shell: process.platform === 'win32' });
    let said = '';
    const hear = (part: Buffer) => (said = (said + part.toString('utf8')).slice(-4000));
    child.stdout.on('data', hear);
    child.stderr.on('data', hear);
    child.on('error', (e) => done(e.message));
    child.on('exit', (code) => done(code === 0 ? null : said.trim() || String(code)));
  });
}
