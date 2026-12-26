import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { linesAround } from './build.ts';
import type { Project } from './project.ts';
import type { Finding } from './types.ts';

/** A large project takes some seconds. What takes this long is left out, and is no reason to stop. */
const MOST = 60_000;
/** The first ones, since one mistake makes many. */
const SAID = 12;

/** Runs the TypeScript of the project itself, so that it says what the editor of its author says. Null when there is none. */
function tsc(root: string): Promise<string> | null {
  let bin: string;
  try {
    bin = createRequire(path.join(root, 'package.json')).resolve('typescript/bin/tsc');
  } catch {
    return null;
  }
  return new Promise((done) => {
    const it = spawn(process.execPath, [bin, '-p', 'tsconfig.json', '--noEmit', '--pretty', 'false'], { cwd: root, stdio: ['ignore', 'pipe', 'ignore'], timeout: MOST });
    let said = '';
    it.stdout.setEncoding('utf8').on('data', (d: string) => (said += d));
    it.on('error', () => done(''));
    it.on('close', () => done(said));
  });
}

/**
 * Putting a program together takes its types out without reading them, so a name written wrong
 * only shows when somebody gets to that line. Here it is said before.
 */
export async function lookAtTypes({ root, how }: Pick<Project, 'root' | 'how'>): Promise<Finding[]> {
  if (how !== 'build' || !existsSync(path.join(root, 'tsconfig.json'))) return [];
  const said = await tsc(root);
  const found: Finding[] = [];
  for (const [, name, line, column, message] of (said ?? '').matchAll(/^(.+?)\((\d+),(\d+)\): error TS\d+: (.*)$/gm)) {
    const file = name.replaceAll('\\', '/');
    const full = path.resolve(root, file);
    // What is wrong in a library is not of whoever uses it.
    if (file.startsWith('..') || file.includes('node_modules/') || !existsSync(full)) continue;
    const spot = { file, line: Number(line), column: Number(column), around: linesAround(readFileSync(full, 'utf8'), Number(line)) };
    found.push({
      ...{ rule: 'types', level: 'warning', path: file, line: spot.line, spot },
      message: { pt: `Os tipos não batem certo: ${message}`, en: `The types do not match: ${message}` },
      fix: { pt: 'Corrija a linha indicada. É provável que falhe quando alguém lá chegar.', en: 'Correct the line that is named. It is likely to fail when somebody gets there.' },
    });
    if (found.length === SAID) break;
  }
  return found;
}
