import { Fail, EXIT } from './fail.ts';
import type { Words } from './lang.ts';
import { KINDS, type Kind } from './types.ts';

type Flag = 'yes' | 'text' | 'number';
type Shape = { flags?: Record<string, Flag>; args?: number };

/** Taken by every command. */
const EVERYWHERE = { json: 'yes', help: 'yes', version: 'yes', lang: 'text', api: 'text', color: 'yes' } as const;

/** Every command, the flags it takes and how many things may follow it. */
export const COMMANDS = {
  new: { args: 2, flags: { name: 'text', id: 'text', in: 'text', list: 'yes', yes: 'yes', open: 'yes', install: 'yes' } },
  dev: { args: 1, flags: { port: 'number', phones: 'number', open: 'yes', browser: 'yes' } },
  check: { args: 1, flags: { fix: 'yes', run: 'yes' } },
  test: { args: 20, flags: { update: 'yes', show: 'yes', only: 'text', in: 'text' } },
  build: { args: 1, flags: { out: 'text', run: 'yes' } },
  login: { args: 0, flags: { name: 'text' } },
  logout: { args: 0 },
  whoami: { args: 0 },
  beta: { args: 1, flags: { notes: 'text', yes: 'yes', run: 'yes' } },
  submit: { args: 1, flags: { notes: 'text', yes: 'yes', run: 'yes' } },
  status: { args: 1, flags: { watch: 'yes' } },
  publish: { args: 1, flags: { id: 'text', yes: 'yes' } },
  withdraw: { args: 1, flags: { id: 'text', yes: 'yes' } },
  testers: { args: 2, flags: { id: 'text', uses: 'number', days: 'number', yes: 'yes' } },
  errors: { args: 1, flags: {} },
  feedback: { args: 1, flags: { open: 'yes' } },
  stats: { args: 1, flags: { days: 'number' } },
  mcp: { args: 1, flags: { yes: 'yes', show: 'yes' } },
  help: { args: 1 },
} as const satisfies Record<string, Shape>;
export type CommandName = keyof typeof COMMANDS;

/** What people type out of habit from other tools. */
const ALSO: Record<string, CommandName> = {
  init: 'new',
  create: 'new',
  start: 'dev',
  studio: 'dev',
  validate: 'check',
  lint: 'check',
  signin: 'login',
  signout: 'logout',
  me: 'whoami',
};

export type Asked = {
  command: CommandName | null;
  kind?: Kind;
  args: string[];
  flags: Record<string, string | number | boolean | undefined>;
};

const isKind = (word: string | undefined): word is Kind => KINDS.includes(word as Kind);
const isCommand = (word: string): word is CommandName => Object.hasOwn(COMMANDS, word);

/** How many slips of the fingers are between two words: a letter more, less, another, or two in each other's place. */
function apart(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i && j ? 0 : i + j)));
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}
export function nearest(word: string, among: readonly string[]): string | undefined {
  const [best] = among.map((it) => [it, apart(word, it)] as const).sort((x, y) => x[1] - y[1]);
  return best && best[1] <= Math.max(1, Math.floor(word.length / 3)) ? best[0] : undefined;
}

/**
 * What was asked for. A kind may come first and only says which one is meant:
 * `zwo mod new shake`, `zwo game dev ./build`.
 */
export function readArgs(argv: readonly string[], w: Words): Asked {
  const loose: string[] = [];
  const given: [name: string, value: string | undefined][] = [];
  for (let i = 0; i < argv.length; i++) {
    const it = argv[i];
    if (it === '--') {
      loose.push(...argv.slice(i + 1));
      break;
    }
    if (it === '-h') given.push(['help', undefined]);
    else if (it === '-v') given.push(['version', undefined]);
    else if (it === '-y') given.push(['yes', undefined]);
    else if (it.startsWith('--')) {
      const cut = it.indexOf('=');
      given.push(cut < 0 ? [it.slice(2), undefined] : [it.slice(2, cut), it.slice(cut + 1)]);
      // Whether the next word belongs to this flag is known once the command is.
      loose.push(`\0${given.length - 1}`);
    } else loose.push(it);
  }

  const words = loose.filter((it) => !it.startsWith('\0'));
  let kind: Kind | undefined;
  if (isKind(words[0])) kind = words.shift() as Kind;
  const said = words.shift();
  const command = said === undefined ? null : isCommand(said) ? said : (ALSO[said] ?? null);
  if (said !== undefined && !command) {
    const near = nearest(said, [...Object.keys(COMMANDS), ...Object.keys(ALSO)]);
    throw new Fail('command.unknown', w.args.unknown(said), { next: near ? `zwo ${kind ? `${kind} ` : ''}${near}` : 'zwo help', code: EXIT.misuse });
  }

  const known: Record<string, Flag> = { ...EVERYWHERE, ...(command ? (COMMANDS[command] as Shape).flags : {}) };
  const flags: Asked['flags'] = {};
  const taken = new Set<string>();
  const help = command ? `zwo help ${command}` : 'zwo help';
  given.forEach(([name, value], n) => {
    const off = name.startsWith('no-') && known[name.slice(3)] === 'yes';
    const key = off ? name.slice(3) : name;
    const takes = known[key];
    if (!takes) {
      const near = nearest(name, Object.keys(known));
      throw new Fail('flag.unknown', w.args.flag(`--${name}`), { why: near ? w.args.near(`--${near}`) : undefined, next: help, code: EXIT.misuse });
    }
    if (takes === 'yes') {
      flags[key] = off ? false : value === undefined || !/^(false|no|0)$/i.test(value);
      return;
    }
    let got = value;
    if (got === undefined) {
      const at = loose.indexOf(`\0${n}`);
      const next = loose[at + 1];
      if (next !== undefined && !next.startsWith('\0')) {
        got = next;
        taken.add(String(at + 1));
      }
    }
    if (got === undefined) throw new Fail('flag.empty', w.args.empty(`--${name}`), { next: help, code: EXIT.misuse });
    const number = Number(got);
    if (takes === 'number' && !(got.trim() && Number.isFinite(number)))
      throw new Fail('flag.number', w.args.number(`--${name}`, got), { next: help, code: EXIT.misuse });
    flags[key] = takes === 'number' ? number : got;
  });

  // The words that a flag took are not things of the command.
  const args = loose.filter((it, i) => !it.startsWith('\0') && !taken.has(String(i)));
  if (isKind(args[0])) args.shift();
  args.shift();
  const most = command ? ((COMMANDS[command] as Shape).args ?? 0) : 0;
  if (args.length > most) throw new Fail('args.many', w.args.many(args[most]), { next: help, code: EXIT.misuse });
  return { command, kind, args, flags };
}
