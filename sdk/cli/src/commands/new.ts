import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { userInfo } from 'node:os';
import path from 'node:path';
import { nearest } from '../args.ts';
import { canAsk, choose, write } from '../ask.ts';
import { EXIT, Fail } from '../fail.ts';
import { said } from '../lang.ts';
import { columns } from '../out.ts';
import type { Run } from '../run.ts';
import { bringOurs, install, managerOf, missingIn } from '../settle.ts';
import { fill, idFor, slugOf, templates, type Template } from '../templates.ts';
import { KINDS } from '../types.ts';
import { dev } from './dev.ts';

const NAME_MOST = 40;
/** What `zwo new` makes when it is told only a name. */
const FIRST = 'world';
/** Files of a template in which the words of the person go. The others are copied as they are. */
const TEXT = /\.(json|html?|[cm]?[jt]sx?|css|md|txt|svg|gd|cs|godot|cfg|tscn|tres|webmanifest|sksl)$|(^|\/)_gitignore$/;

const whoami = (): string => {
  try {
    return userInfo().username;
  } catch {
    return '';
  }
};

function copy(from: Template, to: string, given: Parameters<typeof fill>[2]): number {
  let n = 0;
  const go = (dir: string, within: string) => {
    for (const it of readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, it.name);
      if (it.isDirectory()) {
        if (it.name !== 'node_modules' && it.name !== 'dist') go(file, path.join(within, it.name));
        continue;
      }
      if (within === '' && it.name === 'template.json') continue;
      // npm leaves every .gitignore out of what it publishes.
      const name = it.name === '_gitignore' ? '.gitignore' : it.name;
      const out = path.join(to, within, name);
      mkdirSync(path.dirname(out), { recursive: true });
      const data = readFileSync(file);
      writeFileSync(out, TEXT.test(it.name) ? fill(data.toString('utf8'), name, given) : data);
      n++;
    }
  };
  go(from.folder, '');
  return n;
}

/** Starts from something that already runs: at most three answers, and it is on the screen. */
export async function create(run: Run): Promise<number> {
  const { args, flags, out, w, lang, cwd, asked, me } = run;
  const terminal = { in: process.stdin, out: process.stdout, ink: out.ink };
  const asks = canAsk() && !out.json && !flags.yes;
  const all = templates().filter((t) => !asked.kind || t.kind === asked.kind);
  if (flags.list) {
    out.answer({ ok: true, templates: all.map(({ name, kind, engine, title, about }) => ({ name, kind, engine, title, about })) });
    out.say(`\n${columns(all.map((t) => [`  ${out.ink.violet(t.name)}`, said(t.about, lang)])).join('\n')}\n`);
    return EXIT.ok;
  }
  if (!all.length) throw new Fail('template.none', w.new.noTemplates);

  let from = all.find((t) => t.name === args[0]);
  let into: string | undefined = args[1];
  let called: string | undefined;
  if (args[0] && !from) {
    const near = nearest(
      args[0],
      all.map((t) => t.name),
    );
    // Neither the name of a template nor a slip in one: it is what the new thing is called, and it is made from the first of the list.
    const first = args.length === 1 && !near && slugOf(args[0]) ? all.find((t) => t.name === FIRST) : undefined;
    if (first) {
      [from, into] = [first, slugOf(args[0])];
      const words = args[0].replace(/[-_]+/g, ' ').trim();
      called = words[0].toUpperCase() + words.slice(1);
    } else
      throw new Fail('template.unknown', w.new.noTemplate(args[0]), {
        why: near ? w.args.near(near) : undefined,
        next: 'zwo new --list',
        code: EXIT.misuse,
      });
  }
  if (!from) {
    if (!asks) throw new Fail('template.which', w.new.which, { next: 'zwo new --list', code: EXIT.misuse });
    const kinds = KINDS.filter((k) => all.some((t) => t.kind === k));
    const kind =
      kinds.length > 1
        ? kinds[
            await choose(
              terminal,
              w.new.what,
              kinds.map((k) => ({ name: w.kinds[k], more: w.new.kinds[k] })),
            )
          ]
        : kinds[0];
    const those = all.filter((t) => t.kind === kind);
    from =
      those.length > 1
        ? those[
            await choose(
              terminal,
              w.new.from,
              those.map((t) => ({ name: said(t.title, lang), more: said(t.about, lang) })),
            )
          ]
        : those[0];
  }

  const wrong = (name: string): string | null => {
    if (!slugOf(name)) return w.new.nameEmpty;
    if ([...name].length > NAME_MOST) return w.new.nameLong(NAME_MOST);
    return existsSync(folderFor(name)) && !isFree(folderFor(name)) ? w.new.taken(path.basename(folderFor(name))) : null;
  };
  const folderFor = (name: string) => path.resolve(cwd, typeof flags.in === 'string' ? flags.in : (into ?? slugOf(name)));
  const isFree = (dir: string) => statSync(dir).isDirectory() && readdirSync(dir).every((f) => f.startsWith('.git'));
  let suggested = said(from.title, lang);
  for (let i = 2; wrong(suggested) && i < 50; i++) suggested = `${said(from.title, lang)} ${i}`;
  const name =
    typeof flags.name === 'string'
      ? flags.name.trim()
      : called !== undefined
        ? called
        : asks
          ? await write(terminal, w.new.name, { suggested, wrong })
          : args[1]
            ? path.basename(args[1])
            : suggested;
  const no = wrong(name);
  if (no) throw new Fail('name', no, { next: `zwo new ${from.name} --name "…"`, code: EXIT.misuse });

  const folder = folderFor(name);
  const whose = whoami();
  const id = typeof flags.id === 'string' ? flags.id : idFor(name, whose);
  copy(from, folder, { id, name, creator: whose, slug: slugOf(name) });
  bringOurs(folder);
  const missing = missingIn(folder);
  const shown = path.relative(cwd, folder) || '.';
  let trouble: string | null = null;
  if (missing.length && flags.install !== false) {
    const by = managerOf();
    out.now(`  ${out.ink.gold('◆')} ${w.new.installing(missing.join(', '))}`);
    trouble = by ? await install(folder, by) : w.new.noManager;
    out.wipe();
  }
  out.answer({ ok: true, folder, id, name, template: from.name, ...(trouble ? { install: trouble } : {}) });
  out.say(`\n  ${out.ink.gold('◆')} ${w.new.made(out.ink.bold(name), shown)}`);
  if (trouble) {
    out.say(
      `\n  ${out.ink.amber('!')} ${w.new.notInstalled(missing.join(', '))}\n    ${out.ink.soft(trouble.split('\n').slice(-3).join('\n    '))}\n\n    ${out.ink.violet(`cd ${shown} && ${managerOf() ?? 'npm'} install`)}`,
    );
  }
  if (flags.open === false || out.json || !canAsk()) {
    out.say(`\n    ${out.ink.violet(`cd ${shown}`)}\n    ${out.ink.violet(`${me} dev`)}\n`);
    return EXIT.ok;
  }
  return dev({ ...run, cwd: folder, args: [], flags: { ...flags, open: undefined } });
}
