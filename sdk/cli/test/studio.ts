/**
 * The Studio in a real browser with nobody in front of it, on what `zwo new` makes:
 * each template opens and says nothing wrong, eight phones play together, one of
 * them falls and comes back, and what is saved is on the screen in a moment.
 *
 *   bun run build && bun test/studio.ts [template …]
 */
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { wordsOf } from '../src/lang.ts';
import { Play, type Player } from '../src/play/play.ts';
import { openProject } from '../src/project.ts';
import { templates } from '../src/templates.ts';

const ZWO = path.join(import.meta.dir, '../dist/zwo.mjs');
const w = wordsOf('en');
const FALL = 8000;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const home = mkdtempSync(path.join(tmpdir(), 'zwo-studio-'));
process.env.ZWO_HOME = path.join(home, 'home');
const say = (name: string, how: string) => console.log(`  ${name.padEnd(14)} ${how}`);
function must(yes: unknown, words: string): asserts yes {
  if (!yes) throw new Error(words);
}

let n = 0;
/** With npm, whoever runs this: it takes what is in the folder already for what it is, also while ours are not on the registry. */
function make(name: string): string {
  const folder = path.join(home, `${name}-${++n}`);
  const made = spawnSync('node', [ZWO, 'new', name, '--in', folder, '--no-open', '--json'], { encoding: 'utf8', env: { ...process.env, npm_config_user_agent: undefined } });
  must(made.status === 0, `zwo new ${name}: ${made.stdout}${made.stderr}`);
  return folder;
}
const open = (root: string) => Play.open({ project: openProject(root, '/', w), lang: 'en', w, still: true });
async function quiet(play: Play, name: string): Promise<void> {
  const wrong = (await play.page.lines()).filter((l) => l.level === 'error');
  must(!wrong.length, `${name} says: ${wrong.map((l) => `${l.text} ${l.at?.file ?? ''}:${l.at?.line ?? ''}`).join('\n')}`);
}
/** Waits until something is so, and says how long it took. */
async function until(what: string, is: () => Promise<boolean>, most = 8000): Promise<number> {
  const began = performance.now();
  while (!(await is())) {
    must(performance.now() - began < most, `${what}: not after ${most} ms`);
    await wait(15);
  }
  return Math.round(performance.now() - began);
}

async function opens(name: string): Promise<void> {
  const play = await open(make(name));
  try {
    // Without a graphics card the light and the ground of a world take the processor many seconds to get ready, for each phone.
    // Two people in it are what its own test is about, with no screen.
    const players = await play.players(name.startsWith('world') ? 1 : 2, { room: false });
    await wait(700);
    await quiet(play, name);
    const { findings } = await play.page.studio();
    must(!findings?.some((f) => f.level === 'error'), `${name} would not be taken: ${JSON.stringify(findings)}`);
    say(name, `opened in ${Math.max(...(await Promise.all(players.map(async (p) => (await p.frames()).openedIn ?? 0))))} ms`);
  } finally {
    await play.close();
  }
}

/** What a test prints must not get in the way of what an agent is told. */
async function agent(): Promise<void> {
  const root = make('mod-command');
  const file = path.join(root, 'tests/dice.test.ts');
  writeFileSync(file, `console.log('printed by a test');\n${readFileSync(file, 'utf8')}`);
  const child = spawn('node', [ZWO, 'mcp', root], { stdio: ['pipe', 'pipe', 'ignore'] });
  const asks = [
    { method: 'initialize', params: { protocolVersion: '2025-06-18' } },
    { method: 'tools/call', params: { name: 'phones', arguments: { count: 2 } } },
    { method: 'tools/call', params: { name: 'run_tests', arguments: {} } },
  ];
  let said = '';
  child.stdout.on('data', (part) => (said += part));
  asks.forEach((it, id) => child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, ...it })}\n`));
  child.stdin.end();
  await new Promise((done) => child.on('exit', done));
  const answers = said
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line) as { id: number; result?: { isError?: boolean; content?: { text: string }[] } });
  must(answers.length === asks.length && answers.every((a) => a.result && !a.result.isError), `An agent was told: ${said}`);
  say('an agent', `opened a mod on two phones and ran its tests: ${answers[2].result!.content![0].text.split('\n').length} passed`);
}

async function together(): Promise<void> {
  const root = make('together');
  const play = await open(root);
  const people = async (all: readonly Player[]) => Promise.all(all.map((p) => p.room()));
  try {
    for (const count of [1, 2, 8]) {
      await play.page.reset();
      const began = performance.now();
      const all = await play.players(count);
      await until(`${count} at the table`, async () => (await people(all)).every((r) => r?.people.length === count));
      say('together', `${count} open, and at one table, in ${Math.round(performance.now() - began)} ms`);
      await quiet(play, 'together');
    }
    const all = await play.players(8);
    const [first, second] = all;
    // The others are told only of whoever is away for some seconds.
    await second.fall(FALL);
    await wait(await until('the others see that one fell', async () => (await first.room())!.people.length === 7).then((ms) => FALL - ms));
    const agree = async () => {
      const all8 = await people(all);
      return all8.every((r) => r?.people.length === 8) && new Set(all8.map((r) => JSON.stringify(r!.state))).size === 1;
    };
    const back = await until('they are back, and all see the same', agree);
    say('together', `one of eight fell for ${FALL / 1000} s, and was back ${back} ms after it`);

    const file = path.join(root, 'src/main.ts');
    const took: number[] = [];
    for (let i = 0; i < 5; i++) {
      writeFileSync(file, `${readFileSync(file, 'utf8')}\nconsole.info('version ${i}');\n`);
      const began = performance.now();
      await play.studio.turn();
      await until('the new version on every phone', async () =>
        (await play.page.phones()).every((p) => p.folder === play.studio.host.state.round!.folder && p.painted),
      );
      took.push(Math.round(performance.now() - began));
      await wait(400);
    }
    must(
      (await people(all)).every((r) => r?.people.length === 8),
      'Somebody left the table when it was saved',
    );
    await quiet(play, 'together');
    say('together', `saved, and on eight phones in ${took.join(', ')} ms, nobody left the table`);
  } finally {
    await play.close();
  }
}

try {
  const asked = process.argv.slice(2);
  const all = templates()
    .map((t) => t.name)
    // What an engine exports needs the engine.
    // Of the 3D worlds one is enough: the others are the same page with another file, and are played by their own tests.
    .filter((t) => t !== 'godot' && t !== 'unity' && (asked.length ? asked.includes(t) : !t.startsWith('world-')));
  for (const name of all) await opens(name);
  if (!asked.length || asked.includes('together')) await together();
  if (!asked.length || asked.includes('mod-command')) await agent();
} finally {
  rmSync(home, { recursive: true, force: true });
}
process.exit(0);
