import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** The folder of this package, wherever npm put it: the command runs from `dist/`. */
export const HOME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DIST = path.join(HOME, 'dist');
export const TEMPLATES = path.join(HOME, 'templates');
export const VENDOR = path.join(HOME, 'vendor');

/** Where each system wants a program to keep the settings of a person. */
export function configFolder(env: NodeJS.ProcessEnv = process.env, platform: NodeJS.Platform = process.platform, home = homedir()): string {
  if (env.ZWO_HOME) return env.ZWO_HOME;
  if (platform === 'win32') return path.join(env.APPDATA ?? path.join(home, 'AppData', 'Roaming'), 'zwo');
  if (platform === 'darwin') return path.join(home, 'Library', 'Application Support', 'zwo');
  return path.join(env.XDG_CONFIG_HOME ?? path.join(home, '.config'), 'zwo');
}

export const versionOf = (): string => (JSON.parse(readFileSync(path.join(HOME, 'package.json'), 'utf8')) as { version: string }).version;
