import type { Lang } from './types.ts';
import { en } from './words/en.ts';
import { pt } from './words/pt.ts';

export type { Lang };
export type Words = typeof pt;

const from = (tag: string | undefined): Lang | null => {
  const said = tag?.trim().toLowerCase();
  // "C" and "POSIX" say that nobody chose.
  if (!said || /^(c|posix)(\.|$)/.test(said)) return null;
  return said.startsWith('pt') ? 'pt' : 'en';
};

/** The language of the computer: what was asked for, then what the terminal says, then what the system says. */
export function langOf(asked?: string, env: NodeJS.ProcessEnv = process.env, system = () => Intl.DateTimeFormat().resolvedOptions().locale): Lang {
  return from(asked) ?? from(env.ZWO_LANG) ?? from(env.LC_ALL) ?? from(env.LC_MESSAGES) ?? from(env.LANG) ?? from(system()) ?? 'en';
}

export const wordsOf = (lang: Lang): Words => (lang === 'pt' ? pt : en);

/** What the server, or a manifest, says in both languages. */
export const said = (both: { pt?: string; en?: string } | null | undefined, lang: Lang): string => both?.[lang] || both?.en || both?.pt || '';
