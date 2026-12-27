/**
 * The reference: every export of the packages, as their types say it, with the word that
 * is written on each. And what a manifest may say, from the check of the server. The frame
 * is in both languages; the words of the types are in English, as in an editor.
 *
 *   bun scripts/gen-reference.ts           writes docs/creations/reference, in both languages
 *   bun scripts/gen-reference.ts --check   says which pages are not as the packages are
 *
 * It needs the command line built ("node build.mjs" in sdk/cli), and Go for the manifest.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import type TS from 'typescript';

import { startRules } from '../../sdk/cli/src/closed';
import { LANGS, PAGES, REPO, type Lang } from './blocks';

const CLI = join(REPO, 'sdk/cli');
// The one of the command line: the portal has a TypeScript with no API to read types with.
const ts = (await import(join(CLI, 'node_modules/typescript/lib/typescript.js'))).default as typeof TS;
const PACKAGES = join(CLI, 'dist/packages');
if (!existsSync(join(PACKAGES, 'world/dist/pieces.json'))) throw new Error('The command line is not built. Run "bun install" in sdk/mod, sdk/games, sdk/world and sdk/cli, and then "node build.mjs" in sdk/cli.');

type Both = Record<Lang, string>;
type Module = { from: string; file: string; about: Both };
type Page = { name: string; title: Both; description: Both; intro: Both; modules: Module[]; more?: (lang: Lang) => string };

const PAGES_OF: Page[] = [
  {
    name: 'mod',
    title: { en: 'Reference: @zwosocial/mod', pt: 'Referência: @zwosocial/mod' },
    description: { en: 'Every export of @zwosocial/mod: chat, ui, game, storage, net and device.', pt: 'Tudo o que o @zwosocial/mod exporta: chat, ui, game, storage, net e device.' },
    intro: {
      en: 'Everything that a mod can import, module by module. Your editor shows the same words when you point at a name. How to use it is in [the pages of mods](../mods/message.mdx).',
      pt: 'Tudo o que um mod pode importar, módulo a módulo. O teu editor mostra as mesmas palavras quando apontas para um nome. Como se usa está nas [páginas dos mods](../mods/message.mdx).',
    },
    modules: [
      { from: '@zwosocial/mod/chat', file: 'mod/dist/chat.d.ts', about: { en: 'The chat that the mod works in: messages, commands, buttons, and what everybody shares.', pt: 'A conversa em que o mod trabalha: mensagens, comandos, botões, e o que todos partilham.' } },
      { from: '@zwosocial/mod/ui', file: 'mod/dist/ui.d.ts', about: { en: 'What is drawn: components, styles, effects, questions and hooks.', pt: 'O que se desenha: componentes, estilos, efeitos, perguntas e hooks.' } },
      { from: '@zwosocial/mod/game', file: 'mod/dist/game.d.ts', about: { en: 'A canvas, pictures and sounds, for small games.', pt: 'Um canvas, imagens e sons, para jogos pequenos.' } },
      { from: '@zwosocial/mod/storage', file: 'mod/dist/storage.d.ts', about: { en: 'What stays on this phone.', pt: 'O que fica neste telemóvel.' } },
      { from: '@zwosocial/mod/net', file: 'mod/dist/net.d.ts', about: { en: 'Asking a site.', pt: 'Perguntar a um site.' } },
      { from: '@zwosocial/mod/device', file: 'mod/dist/device.d.ts', about: { en: 'A photo, a recording, a position.', pt: 'Uma foto, uma gravação, uma posição.' } },
      { from: '@zwosocial/mod', file: 'mod/dist/index.d.ts', about: { en: 'What a compiler asks for by itself. You need none of it.', pt: 'O que um compilador pede sozinho. Não precisas de nada disto.' } },
    ],
  },
  {
    name: 'games',
    title: { en: 'Reference: @zwosocial/games', pt: 'Referência: @zwosocial/games' },
    description: { en: 'Every export of @zwosocial/games: the person, rooms, boards, storage and the chat.', pt: 'Tudo o que o @zwosocial/games exporta: a pessoa, salas, tabelas, progresso e a conversa.' },
    intro: {
      en: 'There is one thing to import, `zwo`, and the types of what it gives. How to use it is in [the SDK in ten minutes](../games/sdk.mdx).',
      pt: 'Há uma coisa para importar, `zwo`, e os tipos do que ela dá. Como se usa está em [o SDK em dez minutos](../games/sdk.mdx).',
    },
    modules: [{ from: '@zwosocial/games', file: 'games/dist/index.d.ts', about: { en: 'For any engine that runs in a browser.', pt: 'Para qualquer motor que corra num browser.' } }],
  },
  {
    name: 'world',
    title: { en: 'Reference: @zwosocial/world', pt: 'Referência: @zwosocial/world' },
    description: { en: 'Every export of @zwosocial/world, the world file, and every piece of the kit.', pt: 'Tudo o que o @zwosocial/world exporta, o ficheiro do mundo, e todas as peças do kit.' },
    intro: {
      en: 'For [3D worlds](../worlds/rules.mdx). Measures are metres, seconds and degrees, and `y` goes up. Its tests are in [another page](testing.md).',
      pt: 'Para [mundos 3D](../worlds/rules.mdx). As medidas são metros, segundos e graus, e `y` é para cima. Os testes estão [noutra página](testing.md).',
    },
    modules: [
      { from: '@zwosocial/world', file: 'world/dist/types/index.d.ts', about: { en: 'Opens a world, and everything there is in it.', pt: 'Abre um mundo, e tudo o que há nele.' } },
      { from: '@zwosocial/world/format', file: 'world/dist/types/format.d.ts', about: { en: 'The world file by itself, with no drawing: to read one, write one or look for what is wrong, in a script of yours.', pt: 'O ficheiro do mundo sozinho, sem desenhar nada: para ler um, escrever um ou procurar o que está mal, num script teu.' } },
    ],
    more: pieces,
  },
  {
    name: 'testing',
    title: { en: 'Reference: tests', pt: 'Referência: testes' },
    description: { en: 'What a test can do: the phones of a mod, the people of a world, and the players of a web game.', pt: 'O que um teste pode fazer: os telemóveis de um mod, as pessoas de um mundo, e os jogadores de um jogo web.' },
    intro: {
      en: 'Three ways to try something with no hands: [a mod](../mods/testing.mdx), [a 3D world](../worlds/rounds.mdx#a-test-that-plays-for-you) and [a web game](../games/sdk.mdx#a-test-that-plays-it). All of them run with `npx zwo test`.',
      pt: 'Três maneiras de experimentar sem mãos: [um mod](../mods/testing.mdx), [um mundo 3D](../worlds/rounds.mdx#um-teste-que-joga-por-ti) e [um jogo web](../games/sdk.mdx#um-teste-que-o-joga). Todas correm com `npx zwo test`.',
    },
    modules: [
      { from: '@zwosocial/mod/testing', file: 'mod/dist/testing.d.ts', about: { en: 'Phones in the terminal, for mods.', pt: 'Telemóveis no terminal, para mods.' } },
      { from: '@zwosocial/world/testing', file: 'world/dist/types/testing/index.d.ts', about: { en: 'A world with no screen, and a time of its own.', pt: 'Um mundo sem ecrã, com um tempo só seu.' } },
      { from: 'zwo/test', file: '../test.d.ts', about: { en: 'Web games, played in Chrome.', pt: 'Jogos web, jogados no Chrome.' } },
    ],
  },
];

// ---- the types

const program = ts.createProgram(PAGES_OF.flatMap((p) => p.modules.map((m) => join(PACKAGES, m.file))), {
  module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, target: ts.ScriptTarget.ES2022, strict: true, skipLibCheck: true, types: [], baseUrl: CLI, paths: { '@zwosocial/games': [join(PACKAGES, 'games/dist/index.d.ts')] },
});
const checker = program.getTypeChecker();
const real = (s: TS.Symbol) => (s.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(s) : s);
const ours = (d: TS.Declaration) => !d.getSourceFile().fileName.includes('node_modules');

/** The words over a declaration, without the stars. An example is apart. */
function words(d: TS.Declaration): { said: string; example?: string } {
  const at = ts.isVariableDeclaration(d) ? d.parent.parent : d;
  // The last one is of this. One before it was about what follows, and stayed alone in the types.
  const doc = ts.getJSDocCommentsAndTags(at).filter(ts.isJSDoc).at(-1);
  if (!doc) return { said: '' };
  const example = doc.tags?.find((t) => t.tagName.text === 'example');
  const of = (c: Parameters<typeof ts.getTextOfJSDocComment>[0]) => (ts.getTextOfJSDocComment(c) ?? '').trim();
  return { said: of(doc.comment), example: example && of(example.comment) };
}
/** The declaration as it is written, without the words over it, which are said apart. */
function written(d: TS.Declaration): string {
  const at = ts.isVariableDeclaration(d) ? d.parent.parent : d;
  return at.getText().replace(/^export (?:declare )?|^declare /, '').replaceAll('    ', '  ').trim();
}
/** `<` in a sentence begins a tag, and a brace is nothing in Markdown. */
const plain = (s: string) => s.split(/(`[^`]*`|```[\s\S]*?```)/).map((part, i) => (i % 2 ? part : part.replaceAll('<', '&lt;'))).join('');
const fence = (code: string, language = 'ts') => `\`\`\`${language}\n${code}\n\`\`\``;

type Shown = { name: string; symbol: TS.Symbol };
function entry({ name, symbol }: Shown, level: '###' | '####', taken: Set<string>): string {
  const declarations = (symbol.declarations ?? []).filter((d) => !ts.isModuleDeclaration(d));
  const said = declarations.map(words).filter((w) => w.said || w.example);
  let id = name.toLowerCase();
  while (taken.has(id)) id += '-type';
  taken.add(id);
  return [
    `${level} ${name} {#${id}}`,
    ...[...new Set(said.map((w) => w.said).filter(Boolean))].map(plain),
    fence([...new Set(declarations.map(written))].join('\n')),
    ...said.flatMap((w) => (w.example ? [w.example.startsWith('```') ? w.example : fence(w.example)] : [])),
  ].join('\n\n');
}

/** What is not exported and is still named in what is: without it, half of a type is a riddle. */
function named(all: Shown[]): Shown[] {
  const known = new Set(all.map((it) => it.symbol));
  const out: Shown[] = [];
  const look = (symbol: TS.Symbol) => {
    for (const d of symbol.declarations ?? []) {
      const visit = (n: TS.Node): void => {
        const at = ts.isTypeReferenceNode(n) ? n.typeName : ts.isExpressionWithTypeArguments(n) ? n.expression : ts.isTypeQueryNode(n) ? n.exprName : null;
        const found = at && checker.getSymbolAtLocation(at);
        const it = found && real(found);
        if (it && !known.has(it) && !(it.flags & ts.SymbolFlags.TypeParameter) && it.declarations?.some(ours)) {
          known.add(it);
          out.push({ name: it.name, symbol: it });
          look(it);
        }
        ts.forEachChild(n, visit);
      };
      visit(d);
    }
  };
  all.forEach((it) => look(it.symbol));
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

/** What only a compiler imports, by itself. */
const FOR_COMPILERS = ['@zwosocial/mod/jsx-runtime', '@zwosocial/mod/jsx-dev-runtime'];
/** Every way into a package that has types is on some page. */
function everyWayIn(): void {
  const known = new Set(PAGES_OF.flatMap((p) => p.modules.map((m) => m.from)));
  for (const at of ['mod', 'games', 'world'].map((n) => join(PACKAGES, n)).concat(CLI)) {
    const { name, exports } = JSON.parse(readFileSync(join(at, 'package.json'), 'utf8')) as { name: string; exports: Record<string, string | { types?: string }> };
    for (const [way, to] of Object.entries(exports)) {
      const from = join(name, way);
      if (typeof to === 'object' && to.types && !known.has(from) && !FOR_COMPILERS.includes(from)) throw new Error(`${from} has no place in the reference: add it to PAGES_OF`);
    }
  }
}
everyWayIn();
function exportsOf(m: Module): Shown[] {
  const file = program.getSourceFile(join(PACKAGES, m.file));
  const symbol = file && checker.getSymbolAtLocation(file);
  if (!symbol) throw new Error(`${m.from} has no types: ${m.file}`);
  return checker.getExportsOfModule(symbol).map((s) => ({ name: s.name, symbol: real(s) }));
}
/** Everything that is exported somewhere has a place of its own. */
const placed = new Set(PAGES_OF.flatMap((p) => p.modules).flatMap((m) => exportsOf(m).map((it) => it.symbol)));

const HOUSE: Both = { en: 'Named in the types above, and not exported.', pt: 'Aparecem nos tipos de cima, e não se exportam.' };
function reference(page: Page, lang: Lang): string {
  // The pieces of a world are a part of its page, and not only a name in the code.
  const taken = new Set<string>(page.more ? ['pieces'] : []);
  const shown = new Map<TS.Symbol, string>();
  const parts = page.modules.map((m) => {
    const all = exportsOf(m);
    const values = all.filter((it) => !shown.has(it.symbol));
    values.forEach((it) => shown.set(it.symbol, m.from));
    const rest = named(all).filter((it) => !shown.has(it.symbol) && !placed.has(it.symbol));
    rest.forEach((it) => shown.set(it.symbol, m.from));
    const order = (it: Shown) => (it.symbol.flags & ts.SymbolFlags.Value ? 0 : 1);
    const id = m.from.replace(/^@zwosocial\//, '').replace(/\W+/g, '-');
    const at = id === 'games' || id === 'world' ? `${id}-package` : id;
    taken.add(at);
    return [
      `## ${m.from} {#${at}}`,
      m.about[lang],
      ...values.sort((a, b) => order(a) - order(b)).map((it) => entry(it, '###', taken)),
      ...(rest.length ? [`### ${lang === 'pt' ? 'De que são feitos' : 'What these are made of'} {#${id}-inside}`, HOUSE[lang], ...rest.map((it) => entry(it, '####', taken))] : []),
    ].join('\n\n');
  });
  return [parts.join('\n\n'), page.more?.(lang)].filter(Boolean).join('\n\n');
}

// ---- the pieces of a world

type Piece = { group: string; name: Both; size: number[]; does?: Record<string, unknown>; options?: Record<string, { kind: string; of?: { id: string }[] }> };
const GROUPS: Record<string, Both> = {
  play: { en: 'Course', pt: 'Percurso' }, nature: { en: 'Nature', pt: 'Natureza' }, land: { en: 'Land', pt: 'Terra' }, houses: { en: 'Houses', pt: 'Casas' }, street: { en: 'Street', pt: 'Rua' },
  things: { en: 'Things', pt: 'Coisas' }, light: { en: 'Light', pt: 'Luz' }, water: { en: 'Water', pt: 'Água' }, rides: { en: 'Rides', pt: 'Andar' },
};
function pieces(lang: Lang): string {
  const all = Object.entries(JSON.parse(readFileSync(join(PACKAGES, 'world/dist/pieces.json'), 'utf8')) as Record<string, Piece>);
  const lost = [...new Set(all.map(([, p]) => p.group))].filter((g) => !GROUPS[g]);
  if (lost.length) throw new Error(`There are pieces in a group with no name here: ${lost.join(', ')}`);
  const t = lang === 'pt'
    ? { title: 'As peças', about: `As ${all.length} peças do kit. O nome é o que se escreve em \`piece\`, no ficheiro do mundo e em \`world.spawn\`. As medidas são largura, altura e fundo, em metros.`, head: '| `piece` | | Medidas | Já faz | Em `with` |' }
    : { title: 'The pieces', about: `The ${all.length} pieces of the kit. The name is what is written in \`piece\`, in the world file and in \`world.spawn\`. Measures are width, height and depth, in metres.`, head: '| `piece` | | Measures | Already does | In `with` |' };
  const out = [`## ${t.title} {#pieces}`, t.about];
  for (const [g, name] of Object.entries(GROUPS)) {
    const rows = all.filter(([, p]) => p.group === g).map(([id, p]) => {
      const options = Object.entries(p.options ?? {}).map(([o, it]) => `\`${o}\`${it.of ? `: ${it.of.map((x) => `\`${x.id}\``).join(', ')}` : ''}`);
      return `| \`${id}\` | ${p.name[lang]} | ${p.size.join(' × ')} | ${Object.keys(p.does ?? {}).map((d) => `\`${d}\``).join(', ')} | ${options.join('; ')} |`;
    });
    out.push(`### ${name[lang]} {#pieces-${g}}`, [t.head, '|---|---|---|---|---|', ...rows].join('\n'));
  }
  return out.join('\n\n');
}

// ---- the manifest

type Formats = {
  categories: Record<string, string[]>; limits: Record<string, Record<string, number>>; files: Record<string, string[]>; ages: string[]; engines: string[];
};
await startRules();
const formats = JSON.parse((globalThis as unknown as { zwoFormats(): string }).zwoFormats()) as Formats;
const fields = JSON.parse(spawnSync('go', ['run', 'main.go', join(REPO, 'server/internal/platform/creations'), 'help'], { cwd: join(import.meta.dir, 'checks'), encoding: 'utf8' }).stdout) as Record<string, Both>;

const EVERY = ['format', 'id', 'release', 'name', 'about', 'category', 'icon', 'permissions', 'network', 'age_rating', 'locales', 'description', 'news', 'tags', 'screens', 'min_app_version'];
const OF_GAMES = ['entry', 'cover', 'orientation', 'engine', 'players', 'leaderboards', 'line'];
const OF_MODS = ['kind', 'script', 'resources', 'dependencies', 'bot', 'theme', 'filter'];
const NEEDED = new Set(['format', 'id', 'release', 'name', 'about', 'category', 'icon', 'permissions', 'network', 'age_rating', 'entry', 'cover', 'orientation']);
const NAMES: Record<string, Both> = { game: { en: 'A game', pt: 'Um jogo' }, mod: { en: 'A mod', pt: 'Um mod' }, theme: { en: 'A theme', pt: 'Um tema' }, filter: { en: 'A filter', pt: 'Um filtro' } };
const weight = (n: number) => (n >= 1 << 20 ? `${n / (1 << 20)} MB` : `${n / 1024} KB`);

function manifest(lang: Lang): string {
  const lost = Object.keys(fields).filter((f) => ![...EVERY, ...OF_GAMES, ...OF_MODS].includes(f));
  if (lost.length) throw new Error(`These fields of the manifest are not on the page: ${lost.join(', ')}`);
  const t = lang === 'pt'
    ? { every: 'Em todos', game: 'Só em zwo-game.json', mod: 'Só em zwo-mod.json', field: '| Campo | |', must: ' Obrigatório.', whole: 'Inteiro', kinds: 'Categorias', kindsHead: '| | Categorias |', sizes: 'Tamanhos', sizesHead: '| | O pacote | Ficheiros | Cada ficheiro |', files: 'Ficheiros que entram', filesHead: '| | |',
        first: 'O manifesto diz ao Zwo o que o teu pacote é. Num jogo chama-se `zwo-game.json`. Em tudo o resto, `zwo-mod.json`. Fica na raiz do pacote, que num jogo, num mundo 3D e num mod do `zwo new` é a pasta `public/`, e num tema e num filtro é a própria pasta do projeto. O `zwo new` escreve-o, e o `npx zwo check` diz o que está mal, com a linha.' }
    : { every: 'In all of them', game: 'Only in zwo-game.json', mod: 'Only in zwo-mod.json', field: '| Field | |', must: ' Needed.', whole: 'A whole one', kinds: 'Categories', kindsHead: '| | Categories |', sizes: 'Sizes', sizesHead: '| | The package | Files | Each file |', files: 'Files that go in', filesHead: '| | |',
        first: 'The manifest tells Zwo what your package is. In a game it is called `zwo-game.json`. In everything else, `zwo-mod.json`. It is at the root of the package, which in a game, a 3D world and a mod of `zwo new` is the folder `public/`, and in a theme and a filter the folder of the project itself. `zwo new` writes it, and `npx zwo check` says what is wrong, with the line.' };
  const table = (list: string[]) => [t.field, '|---|---|', ...list.map((f) => `| \`${f}\` | ${plain(fields[f][lang]).replaceAll('|', '\\|')}${NEEDED.has(f) ? t.must : ''} |`)].join('\n');
  const example = {
    format: 'zwo.game', version: 1, id: 'ao.exemplo.corrida', release: '1.0.0', name: 'Corrida de Luanda', about: { pt: 'Chega primeiro à Marginal.', en: 'Be first to the Marginal.' }, category: 'racing',
    icon: 'icon.png', entry: 'index.html', orientation: 'portrait', cover: 'cover.webp', players: { min: 1, max: 8 },
    leaderboards: [{ id: 'best', name: { pt: 'Melhor tempo', en: 'Best time' }, order: 'asc', unit: 'ms', min: 10000, max: 600000 }], permissions: ['rooms', 'leaderboard'], network: [], age_rating: '9+', locales: ['pt', 'en'],
  };
  const kinds = Object.keys(NAMES);
  const limit = (k: string, ...names: string[]) => names.map((n) => formats.limits[k][n]).find((v) => v !== undefined);
  return [
    t.first,
    `## ${t.whole} {#example}`, fence(JSON.stringify(example, null, 2), 'json'),
    `## ${t.every} {#every}`, table(EVERY),
    `## ${t.game} {#game}`, table(OF_GAMES),
    `## ${t.mod} {#mod}`, table(OF_MODS),
    `## ${t.kinds} {#categories}`, [t.kindsHead, '|---|---|', ...kinds.map((k) => `| ${NAMES[k][lang]} | ${formats.categories[k].map((c) => `\`${c}\``).join(', ')} |`)].join('\n'),
    `## ${t.sizes} {#sizes}`, [t.sizesHead, '|---|---|---|---|', ...kinds.map((k) => `| ${NAMES[k][lang]} | ${weight(limit(k, 'package', 'total', 'all')!)} | ${limit(k, 'files')} | ${weight(limit(k, 'file', 'one')!)} |`)].join('\n'),
    `## ${t.files} {#files}`, [t.filesHead, '|---|---|', ...kinds.map((k) => `| ${NAMES[k][lang]} | ${formats.files[k].map((f) => `\`${f}\``).join(' ')} |`)].join('\n'),
  ].join('\n\n');
}

// ---- the pages

const MADE = '<!-- Made by scripts/gen-reference.ts. Change it in the code, and run "bun run gen:reference". -->';
const text = (title: string, description: string, body: string) => `---\ndescription: '${description.replaceAll("'", "''")}'\ntitle: '${title}'\n---\n\n${MADE}\n\n# ${title.replace(/^[^:]+: (@[\w/]+)$/, '`$1`')}\n\n${body}\n`;

const check = process.argv.includes('--check');
let late = 0;
function keep(lang: Lang, name: string, now: string) {
  const at = join(PAGES[lang], 'creations/reference', `${name}.md`);
  if (existsSync(at) && readFileSync(at, 'utf8') === now) return;
  late++;
  if (check) return console.error(`${relative(REPO, at)} is not as the code is. Run "bun run gen:reference" in developers/.`);
  mkdirSync(dirname(at), { recursive: true });
  writeFileSync(at, now);
}
for (const lang of LANGS) {
  for (const p of PAGES_OF) keep(lang, p.name, text(p.title[lang], p.description[lang], `${p.intro[lang]}\n\n${reference(p, lang)}`));
  keep(lang, 'manifest', text(lang === 'pt' ? 'O manifesto' : 'The manifest', lang === 'pt' ? 'Todos os campos de zwo-game.json e de zwo-mod.json, as categorias, os tamanhos e os ficheiros que entram.' : 'Every field of zwo-game.json and zwo-mod.json, the categories, the sizes and the files that go in.', manifest(lang)));
}
if (check && late) process.exit(1);
console.log(check ? 'The reference is as the code is' : `${late} pages written`);
process.exit(0);
