/**
 * Every block of code of the pages about creations is real. This takes them out of the
 * pages, in both languages, and does with them what a reader would: the types, the check
 * of the server, the tests, and the commands as the command line reads them.
 *
 *   bun scripts/test-code.ts              everything but the games, which are played in a browser
 *   bun scripts/test-code.ts shared       the pages with these words in their address
 *   bun scripts/test-code.ts --play       the tests of the games too
 *
 * It needs the command line built: "node build.mjs" in sdk/cli.
 */
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { join, relative } from 'node:path';

import { readArgs } from '../../sdk/cli/src/args';
import { DOINGS, readWorld, RULE_NAMES } from '../../sdk/world/src/format';
import { PIECES } from '../../sdk/world/src/pieces/index';
import { en as WORDS } from '../../sdk/cli/src/words/en';
import { creationBlocks, LANGS, PAGES, pagesIn, REPO, type Block } from './blocks';
import { bringPackages, CLI, isThings, kindOf, projectsOf, readPart, readThings, WORK, writeProject, ZWO, type Kind, type Project } from './projects';

const args = process.argv.slice(2);
const plays = args.includes('--play');
const only = args.filter((a) => !a.startsWith('--'));
const wanted = (page: string) => !only.length || only.some((o) => page.includes(o));

type Wrong = { at: string; what: string };
const wrong: Wrong[] = [];
const say = (at: string, what: string) => void wrong.push({ at, what });
const at = (b: Block, line = 1) => `developers/${b.file.replace(/^developers\//, '')}:${b.line + line - 1}`;

type Ran = { code: number; out: string };
const run = (cwd: string, bin: string, ...given: string[]): Promise<Ran> =>
  new Promise((done) => {
    const child = spawn(bin, given, { cwd, env: { ...process.env, NO_COLOR: '1', LANG: 'en_US.UTF-8', FORCE_COLOR: '0' } });
    let out = '';
    for (const from of [child.stdout, child.stderr]) from.on('data', (part: Buffer) => (out += part.toString()));
    child.on('close', (code) => done({ code: code ?? 1, out }));
  });
/** A few at a time: a compiler takes a processor, and some hundred megabytes. */
async function each<T>(all: readonly T[], most: number, f: (it: T) => Promise<void>): Promise<void> {
  const left = [...all];
  await Promise.all(Array.from({ length: Math.min(most, left.length) }, async () => {
    for (let it = left.shift(); it; it = left.shift()) await f(it);
  }));
}
const AT_ONCE = Math.max(1, Math.min(4, cpus().length - 1));
const TSC = join(CLI, 'node_modules/typescript/bin/tsc');

/** What a compiler says of a file, said of the line of the page. */
function tellTypes(out: string, folder: string, blockOf: (file: string) => { block: Block; from: number } | undefined): void {
  let known = false;
  for (const m of out.matchAll(/^(.+?)\((\d+),\d+\): error (TS\d+: [\s\S]*?)(?=\n\S|$)/gm)) {
    known = true;
    const it = blockOf(m[1].replaceAll('\\', '/'));
    say(it ? at(it.block, Math.max(1, Number(m[2]) - it.from)) : `${folder}/${m[1]}:${m[2]}`, m[3].trim());
  }
  if (!known) say(folder, out.trim().slice(0, 2000));
}

async function testProject(p: Project): Promise<void> {
  const where = `${p.lang} ${p.page} (${p.name})`;
  const block = (file: string) => p.blocks.find((b) => b.title === file);
  // A filter is a recipe and a program for the graphics card, which the check compiles.
  const types = p.kind === 'filter' ? { code: 0, out: '' } : await run(p.folder, 'node', TSC, '-p', '.');
  if (types.code) return tellTypes(types.out, relative(WORK, p.folder), (file) => (block(file) ? { block: block(file)!, from: 0 } : undefined));

  const checked = await run(p.folder, 'node', ZWO, 'check', '--json');
  let said: { error?: { what: string }; findings?: { level: string; rule: string; spot?: { file: string; line: number }; message: { en: string } }[] };
  try {
    said = JSON.parse(checked.out) as typeof said;
  } catch {
    return say(where, checked.out);
  }
  if (said.error) return say(where, said.error.what);
  for (const f of said.findings ?? []) if (f.level !== 'hint') say(f.spot && block(f.spot.file) ? at(block(f.spot.file)!, f.spot.line) : where, `${f.rule}: ${f.message.en}`);

  if (p.kind === 'mod') {
    // Beside the packages, which is where Node looks for what it imports.
    cpSync(join(import.meta.dir, 'smoke.mjs'), join(WORK, 'smoke.mjs'));
    const tried = await run(p.folder, 'node', join(WORK, 'smoke.mjs'), ...p.blocks.filter((b) => b.title!.startsWith('src/')).map((b) => b.title!));
    if (tried.code) return say(where, tried.out);
  }
  const tests = p.blocks.filter((b) => b.title!.endsWith('.test.ts')).map((b) => b.title!);
  if (!tests.length || (p.kind !== 'mod' && p.kind !== 'world' && !plays)) return;
  const played = p.kind === 'mod' ? await run(p.folder, 'node', '--no-warnings', '--test', ...tests) : await run(p.folder, 'node', ZWO, 'test');
  if (played.code) say(at(block(tests[0])!), played.out);
}

// The pieces: each one a file, and one compiler for all of a kind.

const IMPORT = /^import [^;]*;\n?/gm;
/** The code of a piece where the compiler takes it, and how many lines are before its first one. */
function pieceOf(b: Block): { text: string; from: number } {
  const head = `${b.before}${b.before ? '\n' : ''}`;
  const text = b.text;
  if (/^export /m.test(text)) return { text: head + text, from: head.split('\n').length - 1 };
  // What it imports goes over the function that the rest is in, and leaves its lines behind.
  const imports = [...text.matchAll(IMPORT)].map((m) => m[0].trim().replaceAll('\n', ' ')).join(' ');
  const rest = text.replace(IMPORT, (m) => '\n'.repeat(m.split('\n').length - 1));
  const [open, close] = /^\s*(?:\/\/.*\n\s*)*</.test(rest) ? ['export const drawn = () => (<>', '</>);'] : ['export async function piece() {', '}'];
  return { text: `${head}${imports} ${open}\n${rest}\n${close}\nexport {};\n`, from: head.split('\n').length };
}

const COMPILER: Record<Exclude<Kind, 'filter'>, object> = {
  mod: { jsx: 'react-jsx', jsxImportSource: '@zwosocial/mod', lib: ['ES2023'], target: 'ES2022' },
  game: { lib: ['ES2022', 'DOM', 'DOM.Iterable'], target: 'ES2022' },
  world: { lib: ['ES2022', 'DOM', 'DOM.Iterable'], target: 'ES2022' },
};
async function testPieces(kind: keyof typeof COMPILER, pieces: Block[], node = false): Promise<void> {
  const folder = join(WORK, `pieces-${kind}${node ? '-node' : ''}`);
  mkdirSync(folder, { recursive: true });
  if (kind === 'world') cpSync(join(CLI, 'templates/world/src/ilha.world.json'), join(folder, 'ilha.world.json'));
  const known = new Map<string, { block: Block; from: number }>();
  pieces.forEach((b, i) => {
    const { text, from } = pieceOf(b);
    const file = `${b.lang}-${b.page.split('/').at(-1)}-${i}.${kind === 'mod' ? 'tsx' : 'ts'}`;
    known.set(file, { block: b, from });
    writeFileSync(join(folder, file), text);
  });
  const compilerOptions = { ...COMPILER[kind], strict: true, noEmit: true, module: 'ESNext', moduleResolution: 'bundler', skipLibCheck: true, resolveJsonModule: true, types: node ? ['node'] : [], noFallthroughCasesInSwitch: true };
  writeFileSync(join(folder, 'tsconfig.json'), JSON.stringify({ compilerOptions, include: ['*.ts', '*.tsx'] }));
  const { code, out } = await run(folder, 'node', TSC, '-p', '.');
  if (code) tellTypes(out, relative(WORK, folder), (file) => known.get(file));
}

/** The lines of a terminal: whatever is said to `zwo` has to be something that it takes. */
function testCommands(b: Block): void {
  b.text.split('\n').forEach((line, i) => {
    const said = /^\s*(?:\$ )?(?:(?:npx|bunx|pnpm dlx) )?zwo( [^#]*)?(?:#.*)?$/.exec(line);
    if (!said) return;
    const words = [...(said[1] ?? '').matchAll(/"([^"]*)"|(\S+)/g)].map((m) => m[1] ?? m[2]);
    try {
      readArgs(words, WORDS);
    } catch (e) {
      say(at(b, i + 1), (e as Error).message);
    }
  });
}

/**
 * What the console says is quoted in tables: `{/* said in: folder folder *\/}` over one means that the first cell of
 * each row is in the code of those folders, word for word. `…` stands for what changes.
 */
function testQuotes(file: string): void {
  const lines = readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, i) => {
    const folders = /^\{\/\* said in: (.+) \*\/\}$/.exec(line)?.[1].split(' ');
    if (!folders) return;
    const read = (at: string): string => (statSync(at).isDirectory() ? readdirSync(at).filter((n) => !/^(gen|node_modules|tests?)$/.test(n)).map((n) => read(join(at, n))).join('\n') : /\.tsx?$/.test(at) ? readFileSync(at, 'utf8') : '');
    const code = folders.map((f) => read(join(REPO, f))).join('\n');
    let rows = 0;
    for (let n = i + 1; n < lines.length && (lines[n] === '' || lines[n].startsWith('|')); n++) {
      const quote = /^\| `([^`]+)` \|/.exec(lines[n])?.[1];
      if (!quote) continue;
      rows++;
      for (const part of quote.split('…')) if (part.trim().length > 3 && !code.includes(part.trim())) say(`${relative(REPO, file)}:${n + 1}`, `Nothing says "${part.trim()}"`);
    }
    if (!rows) say(`${relative(REPO, file)}:${i + 1}`, 'There is no table under this');
  });
}

const ISLAND = JSON.parse(readFileSync(join(CLI, 'templates/world/src/ilha.world.json'), 'utf8')) as { things: object[] };
/** Rules of a world, said over the island of the template: the kit has nothing to say of them. */
function testRules(place: string, rules: unknown): void {
  for (const f of readWorld({ ...ISLAND, rules }, PIECES).findings) if (f.path.startsWith('rules')) say(place, `${f.path}: ${f.message.en}`);
}
/** A sentence of the rules inside a line of a page, and every one of them on the page that is about them. */
function testSentences(file: string): void {
  const text = readFileSync(file, 'utf8');
  text.split('\n').forEach((line, i) => {
    for (const m of line.matchAll(new RegExp(`\`("(?:${RULE_NAMES.join('|')})": .+?)\``, 'g'))) {
      try {
        testRules(`${relative(REPO, file)}:${i + 1}`, JSON.parse(`{ ${m[1]} }`));
      } catch (e) {
        say(`${relative(REPO, file)}:${i + 1}`, (e as Error).message);
      }
    }
  });
  const has = (words: readonly string[], as: (word: string) => string) => {
    for (const w of words) if (!text.includes(as(w))) say(relative(REPO, file), `"${w}" is in the kit, and not on this page`);
  };
  if (file.endsWith('/worlds/winning.mdx')) has(RULE_NAMES, (w) => `\`"${w}": `);
  if (file.endsWith('/worlds/doing.mdx')) has(DOINGS, (w) => `\`${w}\``);
}

if (!existsSync(ZWO)) {
  console.error('The command line is not built. Run "bun install" in sdk/mod, sdk/games and sdk/cli, and then "node build.mjs" in sdk/cli.');
  process.exit(1);
}
const began = Date.now();
bringPackages();
const blocks = LANGS.flatMap((lang) => creationBlocks(lang)).filter((b) => wanted(b.page));
const projects = LANGS.flatMap((lang) => projectsOf(lang)).filter((p) => wanted(p.page));

for (const b of blocks) {
  if (['sh', 'bash'].includes(b.language)) testCommands(b);
  if (b.language === 'json' && !b.project && !b.none) {
    try {
      if (isThings(b)) {
        const things = readThings(b).map((t, i) => ({ id: `page${i}`, ...t }));
        for (const f of readWorld({ format: 'zwo.world', version: 1, things }, PIECES).findings) if (f.level === 'error' || f.path.includes('things')) say(at(b), `${f.path}: ${f.message.en}`);
      } else {
        const part = readPart(b);
        if (part.rules) testRules(at(b), part.rules);
      }
    } catch (e) {
      say(at(b), (e as Error).message);
    }
  }
}
for (const lang of LANGS) for (const file of pagesIn(join(PAGES[lang], 'creations'))) if (wanted(relative(PAGES[lang], file))) {
  testQuotes(file);
  testSentences(file);
}
const pieces = blocks.filter((b) => ['ts', 'tsx', 'js'].includes(b.language) && !b.project && !b.none);
projects.forEach(writeProject);
await Promise.all((['mod', 'game', 'world'] as const).map((kind) => {
  // Only a test runs in Node. To the rest, what Node has is not there.
  return Promise.all([false, true].map((node) => {
    const those = pieces.filter((b) => kindOf(b) === kind && b.text.includes("'node:") === node);
    return those.length ? testPieces(kind, those, node) : undefined;
  }));
}));
// A game is played in a browser, against the clock: beside others it is slow for a reason that is not its own.
const inChrome = (p: Project) => plays && p.kind === 'game';
await each(projects.filter((p) => !inChrome(p)), AT_ONCE, testProject);
await each(projects.filter(inChrome), 1, testProject);

if (wrong.length) {
  for (const { at: place, what } of wrong) console.error(`${place}\n  ${what.split('\n').join('\n  ')}\n`);
  console.error(`${wrong.length} ${wrong.length === 1 ? 'thing is' : 'things are'} not as the pages say.`);
  process.exit(1);
}
const left = blocks.filter((b) => b.none).length;
console.log(`${projects.length} projects and ${pieces.length} pieces of ${new Set(blocks.map((b) => `${b.lang} ${b.page}`)).size} pages build and run${left ? `, and ${left} blocks are left out with a reason` : ''}. ${((Date.now() - began) / 1000).toFixed(0)} s`);
