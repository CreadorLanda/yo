import type { Asked } from './args.ts';
import { langOf, wordsOf, type Lang, type Words } from './lang.ts';
import { Out } from './out.ts';

/** What every command is given: what was asked, in which language, and where to speak. */
export type Run = {
  asked: Asked;
  args: string[];
  flags: Asked['flags'];
  lang: Lang;
  w: Words;
  out: Out;
  cwd: string;
  /** How this command was called, for the ones it suggests: `zwo`, `npx zwo`, `bunx zwo`. */
  me: string;
};

/** The way the person ran it is the way they can run the next one. */
export function calledAs(env: NodeJS.ProcessEnv = process.env): string {
  const by = env.npm_config_user_agent?.split('/')[0];
  if (env.npm_command === 'exec' || env.npm_lifecycle_event === 'npx') return by === 'pnpm' ? 'pnpm dlx zwo' : 'npx zwo';
  if (by === 'bun' && !env.npm_lifecycle_event) return 'bunx zwo';
  // Inside a script of a project, or installed for everywhere.
  return by && by !== 'bun' && !env.npm_lifecycle_event ? 'npx zwo' : 'zwo';
}

export function runOf(asked: Asked): Run {
  const lang = langOf(typeof asked.flags.lang === 'string' ? asked.flags.lang : undefined);
  const env = asked.flags.color === false ? { ...process.env, NO_COLOR: '1' } : process.env;
  return {
    asked,
    args: asked.args,
    flags: asked.flags,
    lang,
    w: wordsOf(lang),
    out: new Out(!!asked.flags.json, process.stdout, process.stderr, env),
    cwd: process.cwd(),
    me: calledAs(),
  };
}
