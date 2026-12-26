import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

const MAC = ['Google Chrome', 'Microsoft Edge', 'Brave Browser', 'Chromium', 'Google Chrome for Testing'];
const WINDOWS = [
  'Google\\Chrome\\Application\\chrome.exe',
  'Microsoft\\Edge\\Application\\msedge.exe',
  'BraveSoftware\\Brave-Browser\\Application\\brave.exe',
  'Chromium\\Application\\chrome.exe',
];
const LINUX = [
  'google-chrome-stable',
  'google-chrome',
  'chromium',
  'chromium-browser',
  'microsoft-edge-stable',
  'microsoft-edge',
  'brave-browser',
  'chrome',
];

/** The Chrome that the test tools of other people download. A machine that only runs tests often has no other. */
function fromTools(home: string): string[] {
  const found: string[] = [];
  const look = (dir: string, inside: readonly string[]) => {
    try {
      for (const it of readdirSync(dir).sort().reverse()) for (const f of inside) found.push(path.join(dir, it, f));
    } catch {
      /* it was never used here */
    }
  };
  const builds = ['chrome-linux64/chrome', 'chrome-linux/chrome', 'chrome-win64/chrome.exe', 'chrome-win/chrome.exe'];
  look(process.env.PLAYWRIGHT_BROWSERS_PATH ?? path.join(home, '.cache/ms-playwright'), builds);
  look(path.join(home, '.cache/puppeteer/chrome'), builds);
  return found;
}

/** A browser that understands the DevTools protocol, or null. What the person says with CHROME comes first. */
export function findChrome(
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
  home = homedir(),
  exists: (p: string) => boolean = existsSync,
): string | null {
  const asked = env.ZWO_CHROME ?? env.CHROME ?? env.CHROME_PATH;
  if (asked) return exists(asked) ? asked : null;
  const places: string[] = [];
  if (platform === 'darwin')
    for (const app of MAC)
      for (const root of ['/Applications', path.join(home, 'Applications')]) places.push(`${root}/${app}.app/Contents/MacOS/${app}`);
  else if (platform === 'win32') {
    const roots = [env.PROGRAMFILES, env['PROGRAMFILES(X86)'], env.LOCALAPPDATA].filter((r) => r !== undefined);
    for (const it of WINDOWS) for (const root of roots) places.push(path.win32.join(root, it));
  } else {
    const dirs = [...(env.PATH ?? '').split(':'), '/usr/bin', '/usr/local/bin', '/snap/bin'].filter(Boolean);
    for (const it of LINUX) for (const dir of dirs) places.push(path.join(dir, it));
  }
  return [...places, ...fromTools(home)].find(exists) ?? null;
}

/** Chromium from a snap may only write in its own folder. */
export const isSnap = (bin: string): boolean => bin.startsWith('/snap/');
