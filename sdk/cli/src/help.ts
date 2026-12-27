import { COMMANDS, type CommandName } from './args.ts';
import { columns, wrap } from './out.ts';
import type { Run } from './run.ts';

/** The commands as a person meets them: making something, sending it, and what came of it. */
const GROUPS: readonly (readonly [name: 'make' | 'send' | 'after' | 'more', commands: readonly CommandName[]])[] = [
  ['make', ['new', 'dev', 'check', 'test', 'build']],
  ['send', ['login', 'beta', 'submit']],
  ['after', ['status', 'publish', 'withdraw', 'testers', 'errors', 'feedback', 'stats']],
  ['more', ['mcp', 'whoami', 'logout']],
];

export function helpFor(command: CommandName | null, { w, out, me }: Run): string {
  const { ink } = out;
  const lines: string[] = [''];
  if (!command) {
    lines.push(`  ${ink.bold('zwo')}  ${w.help.what}`, '');
    for (const [name, commands] of GROUPS) {
      lines.push(`  ${ink.soft(w.help.groups[name])}`);
      lines.push(...columns(commands.map((c) => [`    ${ink.violet(c)}`, w.help.commands[c].does])), '');
    }
    lines.push(`  ${w.help.more(ink.violet(`${me} help dev`))}`, '');
    return lines.join('\n');
  }
  const it = w.help.commands[command];
  lines.push(
    `  ${ink.bold(`${me} ${command}`)}${it.takes ? ` ${ink.soft(it.takes)}` : ''}`,
    '',
    `  ${wrap(it.long ?? it.does, out.width - 4, '  ')}`,
    '',
  );
  const flags = Object.keys({ ...(COMMANDS[command] as { flags?: object }).flags, json: 1 });
  const said = flags.flatMap((name) => {
    const about = (it.flags as Record<string, string> | undefined)?.[name] ?? (w.help.flags as Record<string, string>)[name];
    return about ? [[`    ${ink.violet(about.startsWith('!') ? `--no-${name}` : `--${name}`)}`, about.replace(/^!/, '')]] : [];
  });
  if (said.length) lines.push(...columns(said), '');
  for (const [line, about] of it.examples ?? []) lines.push(`  ${ink.soft(about)}`, `    ${line.replace(/^zwo\b/, me)}`, '');
  return lines.join('\n');
}
