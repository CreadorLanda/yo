import path from 'node:path';
import { columns, wrap } from '../out.ts';
import type { Project } from '../project.ts';
import type { Run } from '../run.ts';
import type { Finding } from '../types.ts';

const LEVELS = ['error', 'warning', 'hint'] as const;

/** Where a finding is, from the root of the project: its author does not know the package that was made of it. */
export function placeOf(f: Finding, project: Project): string {
  if (f.library) return f.library;
  if (f.spot) return `${f.spot.file}:${f.spot.line}`;
  if (!f.path) return '';
  const from = path.relative(project.root, path.dirname(project.manifest)).replaceAll('\\', '/');
  const file = project.how === 'folder' ? f.path : path.posix.join(from, f.path);
  return f.line ? `${file}:${f.line}` : file;
}

/** What the check found, the worst first: where, what is wrong, and what to do about it. */
export function sayFindings(findings: readonly Finding[], { out, w, lang }: Run, { project }: { project: Project }): void {
  const { ink } = out;
  const mark = { error: ink.red, warning: ink.amber, hint: ink.soft };
  out.say();
  for (const f of findings) {
    const [name, place] = [w.check.levels[f.level], placeOf(f, project)];
    out.say(`  ${mark[f.level](name)}${place ? `  ${ink.violet(place)}` : ''}`);
    out.say(`    ${wrap(f.message[lang], out.width - 6, '    ')}`);
    if (f.fix[lang]) out.say(`    ${ink.soft(wrap(f.fix[lang], out.width - 6, '    '))}`);
    out.say();
  }
  const counts = LEVELS.map((level) => [level, findings.filter((f) => f.level === level).length] as const).filter(([, n]) => n);
  out.say(`  ${columns([counts.map(([level, n]) => mark[level](w.check.count[level](n)))], 2)[0]}\n`);
}
