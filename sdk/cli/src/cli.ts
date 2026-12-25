import { COMMANDS, readArgs, type CommandName } from './args.ts';
import { canAsk, Left } from './ask.ts';
import { EXIT, Fail } from './fail.ts';
import { helpFor } from './help.ts';
import { langOf, wordsOf } from './lang.ts';
import { wrap } from './out.ts';
import { versionOf } from './places.ts';
import { rootOf } from './project.ts';
import { runOf, type Run } from './run.ts';

type Command = (run: Run) => Promise<number | void>;
/** Each one is only loaded when it is asked for. */
const LOAD: Partial<Record<CommandName, () => Promise<Command>>> = {
  new: () => import('./commands/new.ts').then((m) => m.create),
  dev: () => import('./commands/dev.ts').then((m) => m.dev),
  check: () => import('./commands/check.ts').then((m) => m.check),
  build: () => import('./commands/build.ts').then((m) => m.build),
  test: () => import('./commands/test.ts').then((m) => m.test),
  mcp: () => import('./commands/mcp.ts').then((m) => m.mcp),
};

/** Says what went wrong, why, and what to type next. */
function tell(e: unknown, run: Run): number {
  const { out, w } = run;
  if (!(e instanceof Fail)) {
    const { message, stack } = e as Error;
    out.warn(`\n  ${w.fault}\n\n${stack ?? message}\n`);
    out.answer({ ok: false, error: { id: 'fault', what: message } });
    return EXIT.wrong;
  }
  out.answer({ ok: false, error: { id: e.id, what: e.message, why: e.why, next: e.next } });
  if (out.json) return e.code;
  const { ink } = out;
  const next = e.next?.replace(/^zwo\b/, run.me);
  out.warn(`\n  ${ink.red('✕')} ${ink.bold(wrap(e.message, out.width - 4, '    '))}${e.why ? `\n    ${wrap(e.why, out.width - 4, '    ')}` : ''}${next ? `\n\n    ${ink.violet(next)}` : ''}\n`);
  return e.code;
}

export async function main(argv: string[]): Promise<number> {
  let run = runOf({ command: null, args: [], flags: { json: argv.includes('--json') } });
  try {
    run = runOf(readArgs(argv, wordsOf(langOf())));
    const { asked, flags, out, w } = run;
    if (flags.version) {
      out.say(versionOf());
      out.answer({ ok: true, version: versionOf() });
      return EXIT.ok;
    }
    if (flags.help || asked.command === 'help') {
      const about = asked.command === 'help' ? asked.args[0] : asked.command;
      if (about && !Object.hasOwn(COMMANDS, about)) throw new Fail('command.unknown', w.args.unknown(about), { next: 'zwo help', code: EXIT.misuse });
      out.say(helpFor((about as CommandName | undefined) ?? null, run));
      return EXIT.ok;
    }
    // Nothing was said: inside a project the thing to do is to open it, and elsewhere to make one.
    const command = asked.command ?? (rootOf(run.cwd) && !asked.kind ? 'dev' : 'new');
    if (!asked.command && command === 'new' && !canAsk() && !out.json) {
      out.say(helpFor(null, run));
      return EXIT.ok;
    }
    const load = LOAD[command];
    if (!load) throw new Fail('command.unknown', w.args.unknown(command), { next: 'zwo help', code: EXIT.misuse });
    return (await (await load())(run)) ?? EXIT.ok;
  } catch (e) {
    if (e instanceof Left) {
      run.out.say();
      return 130;
    }
    return tell(e, run);
  }
}
