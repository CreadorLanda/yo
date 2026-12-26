import { spawn, type ChildProcess } from 'node:child_process';
import type { Project } from './project.ts';

/** What the command of `run` in zwo.config.json said, and how it ended. */
export type Ran = { code: number; said: string[] };

/** Runs what makes the package: an engine that exports, or a program of the project. `hear` is given each piece of what it says. */
export function runIt({ run, root }: Pick<Project, 'run' | 'root'>, hear: (text: string, wrong: boolean) => void = () => {}, begun?: (child: ChildProcess) => void): Promise<Ran> {
  const said: string[] = [];
  return new Promise((done) => {
    const child = spawn(run!, { cwd: root, shell: true, stdio: ['ignore', 'pipe', 'pipe'] });
    const say = (wrong: boolean) => (part: Buffer) => {
      const text = part.toString('utf8').trimEnd();
      said.push(...text.split('\n'));
      hear(text, wrong);
    };
    child.stdout!.on('data', say(false));
    child.stderr!.on('data', say(true));
    child.on('error', () => done({ code: -1, said }));
    child.on('close', (code) => done({ code: code ?? -1, said }));
    begun?.(child);
  });
}
/** The end of it, which is where what went wrong is said. */
export const lastOf = ({ said }: Ran, most: number): string[] => said.filter((l) => l.trim()).slice(-most);
