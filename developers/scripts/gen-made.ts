/**
 * The tables of the pages that say what the code says: the permissions, the commands of
 * `zwo` and the checks of the server. Each is written between two marks of its page, in
 * both languages, from the place where it is true. Around them, the page is written by hand.
 *
 *   bun scripts/gen-made.ts           writes them
 *   bun scripts/gen-made.ts --check   says which are not as the code is
 *
 * The checks need Go: they are read from its source (scripts/checks).
 */
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import type TS from 'typescript';

import { PERMISSIONS, type Permission, type When } from '../../mobile/data/creations/permissions';
import appEn from '../../mobile/i18n/locales/en';
import appPt from '../../mobile/i18n/locales/pt';
import { THEME_LAYOUT_RANGES } from '../../mobile/data/theme-model';
import { COLOURS, SHAPES } from '../../sdk/cli/studio/stages/theme/knobs';
import { COMMANDS } from '../../sdk/cli/src/args';
import { en as cliEn } from '../../sdk/cli/src/words/en';
import { pt as cliPt } from '../../sdk/cli/src/words/pt';
import { en as studioEn } from '../../sdk/cli/studio/words/en';
import { pt as studioPt } from '../../sdk/cli/studio/words/pt';
import { LANGS, PAGES, REPO, type Lang } from './blocks';

// The one of the command line: the portal has a TypeScript with no API to read code with.
const ts = (await import(join(REPO, 'sdk/cli/node_modules/typescript/lib/typescript.js'))).default as typeof TS;

/** A brace or a `<` in the words of somebody else would be code to the page. */
const plain = (s: string) => s.replace(/[{}<]/g, (c) => `\\${c}`).replaceAll('|', '\\|');

// ---- permissions

const WHEN: Record<Lang, Record<When, string>> = {
  en: { told: 'Never: it is only said', first: 'On installing, or on the first opening', room: 'When it first joins a room', chat: 'The first time in each chat', touch: 'Their own touch is the answer', each: 'Every time' },
  pt: { told: 'Nunca: só se diz', first: 'Ao instalar, ou da primeira vez que abre', room: 'Quando entra pela primeira vez numa sala', chat: 'Da primeira vez em cada conversa', touch: 'O próprio toque é a resposta', each: 'De cada vez' },
};
function permissions(lang: Lang): string {
  const words = (lang === 'pt' ? appPt : appEn).creations as Record<string, string>;
  const kinds = lang === 'pt' ? { game: 'jogos', mod: 'mods' } : { game: 'games', mod: 'mods' };
  const head = lang === 'pt' ? '| Permissão | Para | O que a pessoa lê | Quando é perguntada |' : '| Permission | For | What the person reads | When they are asked |';
  const rows = (Object.entries(PERMISSIONS) as [Permission, (typeof PERMISSIONS)[Permission]][]).map(([name, it]) => {
    const key = name.replaceAll('.', '_');
    const hint = (words[`may_${key}_hint`] ?? '').replace('{{hosts}}', 'api.example.com');
    return `| \`${name}\` | ${it.kinds.map((k) => kinds[k as 'game' | 'mod']).join(', ')} | **${plain(words[`may_${key}`])}.** ${plain(hint)} | ${WHEN[lang][it.when]}${it.risky ? (lang === 'pt' ? ', e está desligada até a pessoa a ligar' : ', and it is off until the person turns it on') : ''} |`;
  });
  return [head, '|---|---|---|---|', ...rows].join('\n');
}

// ---- commands

type Said = { does: string; takes: string; long?: string; flags: Record<string, string>; examples: readonly (readonly [string, string])[] };
function commands(lang: Lang): string {
  const { help } = lang === 'pt' ? cliPt : cliEn;
  const t = lang === 'pt' ? { option: 'Opção', yes: 'Não pergunta nada', id: 'De que criação', in: 'Em que pasta' } : { option: 'Option', yes: 'Asks nothing', id: 'Of which creation', in: 'In which folder' };
  return (Object.entries(help.commands) as [keyof typeof COMMANDS, Said][])
    .map(([name, it]) => {
      const shape = COMMANDS[name] as { flags?: Record<string, string> };
      const flags = Object.entries(shape.flags ?? {}).map(([flag, takes]) => {
        const said = it.flags[flag] ?? (flag === 'yes' ? help.flags.yes : flag === 'in' ? t.in : t.id);
        const off = said.startsWith('!');
        return `| \`--${off ? 'no-' : ''}${flag}${takes === 'yes' ? '' : takes === 'number' ? ' <n>' : ' "…"'}\` | ${plain(off ? said.slice(1) : said)} |`;
      });
      const wide = Math.max(0, ...it.examples.map(([c]) => c.length));
      return [
        `### zwo ${name} {#${name}}`,
        '',
        plain(it.long ?? `${it.does}.`),
        '',
        // What it takes, and not something to type.
        '```text',
        `zwo ${name}${it.takes ? ` ${it.takes}` : ''}`,
        '```',
        ...(flags.length ? ['', `| ${t.option} | |`, '|---|---|', ...flags] : []),
        ...(it.examples.length ? ['', '```sh', ...it.examples.map(([c, why]) => `${c.padEnd(wide)}   # ${why.charAt(0).toLowerCase()}${why.slice(1)}`), '```'] : []),
      ].join('\n');
    })
    .join('\n\n');
}

// ---- checks

type Text = { pt: string; en: string };
type Rule = { rule: string; level: 'error' | 'warning' | 'hint'; say: Text; fix: Text };
/** What only a graphics card can say of a filter is not in the server, but in the app and in `zwo check` (mobile/data/lens/check.ts). */
function ofTheCard(): Rule[] {
  const file = ts.createSourceFile('check.ts', readFileSync(join(REPO, 'mobile/data/lens/check.ts'), 'utf8'), ts.ScriptTarget.ES2022, true);
  const out: Rule[] = [];
  const text = (n: TS.Node): string => (ts.isStringLiteralLike(n) ? n.text : ts.isTemplateExpression(n) ? n.head.text + n.templateSpans.map((s) => `…${s.literal.text}`).join('') : '…');
  const visit = (n: TS.Node): void => {
    if (ts.isCallExpression(n) && n.expression.getText() === 'add') {
      const [rule, level] = n.arguments;
      const says = (it: TS.Node): void => {
        if (ts.isCallExpression(it) && it.expression.getText() === 'say') {
          const [pt, en, fixPt, fixEn] = it.arguments.map(text);
          if (ts.isStringLiteralLike(level)) out.push({ rule: text(rule), level: level.text as Rule['level'], say: { pt, en }, fix: { pt: fixPt, en: fixEn } });
        } else ts.forEachChild(it, says);
      };
      n.arguments.forEach(says);
    }
    ts.forEachChild(n, visit);
  };
  visit(file);
  if (!out.some((r) => r.rule === 'filter.slow')) throw new Error('The check of filters is written in another way: mobile/data/lens/check.ts');
  return out;
}
let rules: Rule[] | undefined;
function readRules(): Rule[] {
  if (rules) return rules;
  const { status, stdout, stderr } = spawnSync('go', ['run', 'main.go', join(REPO, 'server/internal/platform/creations')], { cwd: join(import.meta.dir, 'checks'), encoding: 'utf8' });
  if (status) throw new Error(`The checks could not be read: ${stderr}`);
  return (rules = [...(JSON.parse(stdout) as Rule[]), ...ofTheCard()]);
}
const GROUPS: readonly (readonly [prefixes: string, en: string, pt: string])[] = [
  ['manifest module', 'The manifest', 'O manifesto'],
  ['permission network', 'Permissions and network', 'Permissões e rede'],
  ['code engine secret', 'The code', 'O código'],
  ['file path size', 'The files', 'Os ficheiros'],
  ['picture', 'Pictures', 'Imagens'],
  ['words', 'What people read', 'O que as pessoas leem'],
  ['theme', 'Themes', 'Temas'],
  ['filter', 'Filters', 'Filtros'],
];
const LEVELS: Record<Lang, Record<Rule['level'], string>> = {
  en: { error: 'Refused', warning: 'A person looks', hint: 'Would be better' },
  pt: { error: 'Recusado', warning: 'Uma pessoa olha', hint: 'Seria melhor' },
};
function checks(lang: Lang): string {
  const all = readRules();
  const prefix = (r: string) => r.split('.')[0];
  const lost = [...new Set(all.map((r) => prefix(r.rule)))].filter((p) => !GROUPS.some(([ps]) => ps.split(' ').includes(p)));
  if (lost.length) throw new Error(`These rules are in no group of the page: ${lost.join(', ')}`);
  return GROUPS.map(([prefixes, en, pt]) => {
    const those = all.filter((r) => prefixes.split(' ').includes(prefix(r.rule)));
    const names = [...new Set(those.map((r) => r.rule))].sort((a, b) => Number(b.endsWith('*')) - Number(a.endsWith('*')) || a.localeCompare(b));
    const parts = names.map((name) => {
      const any = name.endsWith('*');
      const title = any ? (lang === 'pt' ? '`manifest.` e o nome do campo' : '`manifest.` and the name of the field') : `\`${name}\``;
      const lines = those
        .filter((r) => r.rule === name)
        .map((r) => {
          const fix = r.fix[lang].replace(/^…$/, '');
          return `- **${LEVELS[lang][r.level]}.** ${plain(r.say[lang])}${fix ? ` *${plain(fix)}*` : ''}`;
        });
      return `### ${title} {#${name.replace(/\W+/g, '-').replace(/-$/, '')}}\n\n${lines.join('\n')}`;
    });
    return `## ${lang === 'pt' ? pt : en}\n\n${parts.join('\n\n')}`;
  }).join('\n\n');
}

// ---- keys of the Studio

/** The Studio is a page, and cannot be opened here: which key does what is read from its source, and the words from its words. */
function keys(lang: Lang): string {
  const w = lang === 'pt' ? studioPt : studioEn;
  const source = readFileSync(join(REPO, 'sdk/cli/studio/actions.ts'), 'utf8');
  const names: Record<string, string> = {
    palette: w.palette.ask, character: w.character, place: `${w.phones} / ${w.world}`, device: w.onPhone, send: w.send, add: w.addPhone, drop: w.dropPhone, everyone: w.everyone,
    dark: `${w.light} / ${w.dark}`, theme: w.theme, size: w.size, turn: w.turn, lang: w.lang, letters: w.letters, calm: w.calm, net: w.net, fall: w.fall, ring: w.ring,
    leave: w.leave, watch: w.watch, export: w.exportAgain, reload: w.reload, sound: w.sound.all, find: w.design.find, undo: w.design.undo, redo: w.design.redo,
    panel: w.showPanel, 'studio-dark': `${w.studio}: ${w.light.toLowerCase()} / ${w.dark.toLowerCase()}`, 'studio-lang': 'Português / English',
  };
  const found = [...source.matchAll(/id: '([a-z-]+)',[^}]*?(?:\{[^}]*\}[^}]*?)*?keys: '([^']+)'/g)].map((m) => [m[1], m[2]] as const);
  const lost = found.filter(([id]) => !names[id]).map(([id]) => id);
  const gone = Object.keys(names).filter((id) => !found.some(([f]) => f === id));
  if (lost.length || gone.length) throw new Error(`The keys of the Studio changed. New: ${lost.join(', ') || 'none'}. Gone: ${gone.join(', ') || 'none'}.`);
  const each = lang === 'pt' ? '| **1** a **8** | Só esse telemóvel |' : '| **1** to **8** | That phone alone |';
  const tabs = lang === 'pt' ? '| **Shift 1**, **Shift 2**… | Cada separador ao lado |' : '| **Shift 1**, **Shift 2**… | Each tab at the side |';
  return [lang === 'pt' ? '| Tecla | |' : '| Key | |', '|---|---|', ...found.map(([id, key]) => `| **${key.replaceAll('+', key === '+' ? '+' : ' ')}** | ${plain(names[id])} |`), each, tabs].join('\n');
}

// ---- themes

type Design = { colour: Record<string, string>; knob: Record<string, string>; parts: Record<string, string>; grounds: Record<string, string>; pick: Record<string, string> };
const designOf = (lang: Lang) => (lang === 'pt' ? studioPt : studioEn).design as unknown as Design;
function colours(lang: Lang): string {
  const d = designOf(lang);
  const head = lang === 'pt' ? '| Em | Campo | |' : '| In | Field | |';
  return [head, '|---|---|---|', ...COLOURS.flatMap((g) => g.colours.map((c) => `| \`${c.part}\` | \`${c.key}\` | ${plain(d.colour[c.key])} |`))].join('\n');
}
function shapes(lang: Lang): string {
  const d = designOf(lang);
  const pt = lang === 'pt';
  return SHAPES.map((g) => {
    const rows = g.knobs.map((k) => {
      const range = THEME_LAYOUT_RANGES[k.key];
      const takes = k.kind === 'pick' ? k.of.map((v) => `\`"${v}"\``).join(', ') : k.kind === 'turn' ? '`true`, `false`' : range ? `${range[0]} ${pt ? 'a' : 'to'} ${range[1]}` : pt ? 'um número' : 'a number';
      return `| \`${k.key}\` | ${plain(d.knob[k.key])} | ${takes} |`;
    });
    return `**${plain(d.parts[g.id])}**\n\n${pt ? '| Campo | | Aceita |' : '| Field | | Takes |'}\n|---|---|---|\n${rows.join('\n')}`;
  }).join('\n\n');
}

const MADE: Record<string, (lang: Lang) => string> = { permissions, commands, checks, keys, colours, shapes };
const FILES = { colours: 'creations/themes.mdx', shapes: 'creations/themes.mdx', keys: 'creations/studio.mdx', permissions: 'creations/permissions.mdx', commands: 'creations/cli.mdx', checks: 'creations/checks.mdx' };

const check = process.argv.includes('--check');
let late = 0;
for (const [name, page] of Object.entries(FILES))
  for (const lang of LANGS) {
    const at = join(PAGES[lang], page);
    const was = readFileSync(at, 'utf8');
    const [open, close] = [`{/* made: ${name}. Change it in the code, and run "bun run gen:made". */}`, '{/* made ends */}'];
    const [from, to] = [was.indexOf(open), was.indexOf(close, was.indexOf(open))];
    if (from < 0 || to < from) throw new Error(`${relative(REPO, at)} has no place for ${name}: ${open} … ${close}`);
    const now = `${was.slice(0, from + open.length)}\n\n${MADE[name](lang)}\n\n${was.slice(to)}`;
    if (now === was) continue;
    late++;
    if (check) console.error(`${relative(REPO, at)} is not as the code is. Run "bun run gen:made" in developers/.`);
    else writeFileSync(at, now);
  }
if (check && late) process.exit(1);
console.log(check ? 'The tables are as the code is' : `${late} pages written`);
