import type { Out } from '../out.ts';
import type { Problem } from '../types.ts';

/** What does not compile, as a good compiler says it: where, what, and the lines around it. */
export function sayProblems(problems: readonly Problem[], out: Out, most = 5): void {
  const { ink } = out;
  for (const p of problems.slice(0, most)) {
    const mark = p.level === 'error' ? ink.red('✕') : ink.amber('!');
    out.say(`\n  ${mark} ${ink.bold(p.text)}`);
    if (p.file) out.say(`    ${ink.violet(p.line ? `${p.file}:${p.line}:${p.column}` : p.file)}`);
    if (p.around) {
      const wide = String(p.around.at(-1)!.line).length;
      out.say();
      for (const l of p.around) {
        const here = l.line === p.line;
        out.say(`    ${here ? ink.red('>') : ' '} ${ink.soft(String(l.line).padStart(wide))}  ${here ? l.text : ink.soft(l.text)}`);
        if (here && p.column)
          out.say(`      ${' '.repeat(wide)}  ${' '.repeat(p.column - 1)}${ink.red('^'.repeat(Math.max(1, Math.min(p.length ?? 1, 40))))}`);
      }
    }
    for (const n of p.notes ?? []) out.say(`    ${n}`);
  }
}
