import { spawn } from 'node:child_process';
import { accessSync, constants } from 'node:fs';
import path from 'node:path';

/** How each editor is told the line. What is not here gets only the file. */
const TELLS: readonly [RegExp, (file: string, line: number, column: number) => string[]][] = [
  [/^(code|code-insiders|cursor|codium|vscodium|windsurf|trae)$/, (f, l, c) => ['--goto', `${f}:${l}:${c}`]],
  [/^(zed|zeditor|subl|sublime_text|atom|hx|helix)$/, (f, l, c) => [`${f}:${l}:${c}`]],
  [/^(webstorm|idea|phpstorm|rider|fleet)$/, (f, l, c) => ['--line', String(l), '--column', String(c), f]],
  [/^(notepad\+\+)$/, (f, l, c) => [`-n${l}`, `-c${c}`, f]],
  [/^(mate|kate|gedit|gnome-text-editor)$/, (f, l) => ['--line', String(l), f]],
];
const COMMON = ['code', 'cursor', 'codium', 'windsurf', 'zed', 'subl', 'webstorm', 'idea', 'kate', 'gedit'];
/** These draw in the terminal, which is taken by the command that is running. */
const IN_TERMINAL = /^(vi|vim|nvim|nano|emacs|micro|hx|helix|joe|ed)$/;

const isWindows = process.platform === 'win32';
export function onPath(name: string, env: NodeJS.ProcessEnv = process.env): string | null {
  const ends = isWindows ? ['.cmd', '.exe', '.bat'] : [''];
  for (const dir of (env.PATH ?? '').split(path.delimiter))
    for (const end of ends) {
      const full = path.join(dir, name + end);
      try {
        accessSync(full, constants.X_OK);
        return full;
      } catch {
        /* not here */
      }
    }
  return null;
}

/** Opens a file at a line in the editor of the person. Answers with its name, or null when none was found. */
export function openInEditor(file: string, line: number, column: number, env: NodeJS.ProcessEnv = process.env): string | null {
  const asked = [env.ZWO_EDITOR, env.VISUAL, env.EDITOR].filter((e): e is string => !!e).map((e) => e.split(' ')[0]);
  for (const name of [...asked, ...COMMON]) {
    const base = path
      .basename(name)
      .replace(/\.(cmd|exe|bat)$/i, '')
      .toLowerCase();
    if (IN_TERMINAL.test(base)) continue;
    const bin = path.isAbsolute(name) ? name : onPath(name, env);
    if (!bin) continue;
    const args = TELLS.find(([is]) => is.test(base))?.[1](file, line, column) ?? [file];
    spawn(bin, args, { stdio: 'ignore', detached: true, shell: isWindows && /\.(cmd|bat)$/i.test(bin) })
      .on('error', () => {})
      .unref();
    return base;
  }
  return null;
}

/** Shows an address in the browser the person uses. */
export function openInBrowser(url: string): void {
  const [bin, ...args] =
    process.platform === 'darwin' ? ['open', url] : isWindows ? ['cmd', '/c', 'start', '', url.replaceAll('&', '^&')] : ['xdg-open', url];
  spawn(bin, args, { stdio: 'ignore', detached: true })
    .on('error', () => {})
    .unref();
}
