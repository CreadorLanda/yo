/**
 * The addon with a real Godot, from the template to two phones that race in the closed page of the server.
 *
 *   GODOT=/path/to/godot node tests/browser.mjs        it needs the export templates of the same version
 *   KEEP=/a/folder …                                   leaves the exported game there
 *   CHROME=/path/to/chrome …                           another browser
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { openChrome } from '../../../games/tools/chrome.mjs';
import { bench, folder } from '../../games/tests/bench/bench.mjs';
import { check } from '../../games/tests/bench/check.mjs';
import { make } from '../../games/tests/bench/template.mjs';

const here = path.join(import.meta.dirname, '..');
const godot = process.env.GODOT ?? 'godot';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const wrong = [];
const must = (yes, what) => {
  if (yes) return;
  wrong.push(what);
  console.error(what);
};
const until = async (ask, ms = 60000) => {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(60)) if (await ask()) return true;
  return false;
};
const run = (project, ...words) => {
  const { status, stdout, stderr } = spawnSync(godot, ['--headless', '--path', project, ...words], {
    encoding: 'utf8',
    maxBuffer: 1 << 28,
  });
  const said = `${stdout}${stderr}`;
  const errors = said.split('\n').filter((line) => /^(SCRIPT |USER )?ERROR|Parse Error|WRONG/.test(line));
  must(status === 0 && !errors.length, `godot ${words.join(' ')}: ${status}\n${errors.join('\n') || said.slice(-2000)}`);
  return said;
};

const dir = mkdtempSync(path.join(tmpdir(), 'zwo-godot-'));
const chrome = await openChrome(['--site-per-process']);
try {
  // ---- without a browser: the room, against the answers of the web SDK
  const stories = path.join(dir, 'stories.json');
  execFileSync('bun', [path.join(here, '../games/tests/stories.ts'), stories, process.env.STORIES ?? '150']);
  run(here, '--import');
  console.log(run(here, '-s', 'tests/run.gd', '--', stories).match(/\d+ right, \d+ wrong/)?.[0]);

  // ---- the template, as `zwo new` makes it
  const project = make('godot', path.join(dir, 'game'));
  cpSync(path.join(here, 'addons'), path.join(project, 'addons'), { recursive: true });
  run(project, '--import');
  run(project, '--export-release', 'Zwo', 'build/index.html');
  const build = path.join(project, 'build');
  const files = folder(build);
  delete files['.gdignore'];
  for (const name of ['index.html', 'index.wasm', 'index.pck', 'zwo-engine.js', 'zwo-game.json', 'icon.webp', 'cover.webp'])
    must(files[name], `${name} is not in the export`);
  for (const { level, rule, path: at, message } of await check(files))
    must(level === 'hint' || (at === 'index.js' && level === 'warning'), `${level} ${rule} ${at} ${message.en}`);
  const weigh = (all) => (all.reduce((n, name) => n + files[name].length, 0) / 1024 / 1024).toFixed(1);
  console.log(`${weigh(Object.keys(files))} MB, of which ${weigh(['index.pck'])} are the game`);

  // ---- two phones in a room
  const at = await bench({ files, phones: 2, hello: { start: { room: true } } });
  const page = await chrome.page({ width: 760, height: 660, scale: 0, touch: false });
  const began = Date.now();
  await page.go(at.app);
  must(await until(() => page.run(() => app.phones.every((p) => p.said.some((m) => m.type === 'painted')))), 'it never paints');
  console.log(`two at once opened in ${Date.now() - began} ms`);
  must(
    await page.run(() => app.phones.every((p) => p.said.some((m) => m.type === 'progress' && m.done < 1))),
    'does not say how much has loaded',
  );
  must(await until(() => page.run(() => app.phones.every((p) => p.state.get('race')))), 'there is no race');
  await page.cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x: 200, y: 400, button: 'left', clickCount: 1, buttons: 1 });
  const far = (i) => page.run((i) => app.phones[1 - i].mine.get(app.phones[i].person.id)?.get('at')?.['~Vector2']?.[0] ?? 0, i);
  must(await until(async () => (await far(0)) > 900 && (await far(1)) > 900), 'the phones do not see each other move');
  await page.run(() => app.say(0, { say: 'pause' }));
  await sleep(500);
  const stood = await far(0);
  await sleep(1200);
  must((await far(0)) === stood, 'goes on in a pause');
  await page.run(() => app.say(0, { say: 'resume' }));
  must(await until(async () => (await far(0)) > stood), 'does not go on after a pause');
  await page.run(() =>
    app.say(1, { say: 'theme', hello: { theme: { dark: true, main: '#FF5A5F' }, insets: [60, 0, 20, 0], letters: 1.6 } }),
  );
  await sleep(600);
  const broke = [...page.errors, ...(await page.run(() => app.phones.flatMap((p) => p.errors.map((e) => e.stack ?? e.message))))];
  must(!broke.length, `errors: ${broke.join('\n')}`);
  await page.close();
  at.close();

  // ---- by itself in a browser, and on a phone that is too old
  for (const old of [false, true]) {
    const alone = await bench({ files, phones: 1 });
    const one = await chrome.page({ width: 360, height: 640, scale: 1, touch: false });
    if (old)
      await one.cmd('Page.addScriptToEvaluateOnNewDocument', {
        source: 'WebAssembly.instantiate = () => Promise.reject(new Error("no"))',
      });
    await one.go(`${alone.plain}?lang=pt`);
    if (old)
      must(
        await until(() => one.run(() => /browser mais recente/.test(document.body.textContent)), 8000),
        'an old phone is told nothing',
      );
    else
      must(
        await until(() => one.run(() => !document.querySelector('.zwo-opens') && document.querySelector('canvas').width > 300)),
        'does not open by itself',
      );
    must(!one.errors.length, `by itself: ${one.errors.join('\n')}`);
    await one.close();
    alone.close();
  }
  if (process.env.KEEP) cpSync(build, process.env.KEEP, { recursive: true });
} finally {
  await chrome.close();
  rmSync(dir, { recursive: true, force: true });
}
if (wrong.length) {
  console.error(`${wrong.length} wrong`);
  process.exit(1);
}
console.log('Godot plays in the closed page, with two in a room.');
