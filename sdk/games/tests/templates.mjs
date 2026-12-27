/**
 * Holds each web template to what a creator is told that it is: it compiles, it runs on a phone of 2020, and it keeps
 * its side of the line (sections 5 and 6 of docs/tech/creators.md) in the closed page of the server.
 *
 *   node tests/templates.mjs [template]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { openChrome } from '../../../games/tools/chrome.mjs';
import { bench, folder } from './bench/bench.mjs';
import { check } from './bench/check.mjs';
import { make, names, put, TEMPLATES } from './bench/template.mjs';
import { tooNew } from './phones.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const here = path.join(import.meta.dirname, '..');
const modules = path.join(here, 'node_modules');
/** What a page can say that a phone of 2020 does not know. `gap` in a row of buttons only came with Chrome 84. */
const LATE = [/color-mix\(/, /:has\(/, /[;{\s](translate|rotate|scale|inset|aspect-ratio|gap):/, /\d(d|s|l)v[hw]\b/, /&\s*[.:#]/];
const only = process.argv[2];
const wrong = [];
const dir = mkdtempSync(path.join(tmpdir(), 'zwo-templates-'));
// What goes to npm, with the types that an editor finds in it.
execFileSync(process.execPath, [path.join(here, 'build.mjs')]);
const chrome = await openChrome(['--site-per-process']);

async function hold(name) {
  const must = (yes, what) => yes || wrong.push(`${name}: ${what}`);
  const about = JSON.parse(readFileSync(path.join(TEMPLATES, name, 'template.json'), 'utf8'));
  must(
    ['pt', 'en'].every((l) => about.title?.[l] && about.about?.[l]) && Number.isInteger(about.order),
    'template.json does not say what it is',
  );
  const title = 'O Jogo "D’Ela" & <Companhia>';
  const at = make(name, path.join(dir, name), { title });
  const { dependencies } = JSON.parse(readFileSync(path.join(at, 'package.json'), 'utf8'));
  for (const it of Object.keys(dependencies).filter((d) => d !== '@zwosocial/games')) {
    const { version } = JSON.parse(readFileSync(path.join(modules, it, 'package.json'), 'utf8'));
    must(
      dependencies[it].replace('^', '') === version,
      `asks for ${it} ${dependencies[it]}, and it was only tried with ${version}`,
    );
  }

  const files = await put(at, { modules: [modules] });
  // The types, as an editor finds them. What is not in the project is taken from here.
  const paths = {
    '@zwosocial/games': [path.join(here, 'dist/index.d.ts')],
    'zwo/test': [path.join(here, '../cli/test.d.ts')],
    phaser: [`${modules}/phaser/types/phaser.d.ts`],
    three: [`${modules}/@types/three`],
    'three/addons/*': [`${modules}/@types/three/examples/jsm/*`],
  };
  const config = JSON.parse(readFileSync(path.join(at, 'tsconfig.json'), 'utf8'));
  writeFileSync(
    path.join(at, 'tsconfig.json'),
    JSON.stringify({
      ...config,
      compilerOptions: { ...config.compilerOptions, noUnusedLocals: true, noUnusedParameters: true, paths },
    }),
  );
  try {
    execFileSync(process.execPath, [path.join(modules, 'typescript/bin/tsc'), '-p', at], { encoding: 'utf8' });
  } catch (e) {
    must(false, `types\n${e.stdout}`);
  }
  const code = files['main.js'].toString();
  // Without it the app waits a second for nothing, and whoever learns from this would never know that it can be said.
  must(/\bpainted\(/.test(Object.values(folder(path.join(at, 'src'))).join('\n')), 'never says that it has painted');
  must(!tooNew(code).length, `a phone of 2020 cannot read ${tooNew(code).join(', ')}`);
  for (const page of ['index.html', 'style.css'])
    for (const late of LATE)
      must(!late.test(files[page]), `${page} says ${late.exec(files[page])?.[0]}, which a phone of 2020 does not know`);
  const manifest = JSON.parse(files['zwo-game.json'].toString());
  must(manifest.name === title && manifest.id === 'ao.exemplo.jogo', 'its manifest has another name');
  for (const it of [manifest.icon, manifest.cover, manifest.entry]) must(files[it], `${it} is not there`);

  // A hint is what every game with this engine has. What a reviewer would have to look at is not for a template to have.
  for (const { level, rule, path: at, line, message } of await check(files))
    must(level === 'hint', `${level} ${rule} ${at}:${line} ${message.en}`);

  const box = await bench({ files, phones: manifest.players.max > 1 ? 2 : 1 });
  const page = await chrome.page({ width: 760, height: 660, scale: 0, touch: false });
  try {
    await page.go(box.app);
    const until = async (ask, ms) => {
      for (const end = Date.now() + ms; Date.now() < end; await sleep(50)) if (await ask()) return true;
      return false;
    };
    must(
      await until(() => page.run(() => app.phones.every((p) => p.said.some((m) => m.type === 'painted'))), 20000),
      'never paints',
    );
    must((await page.within(0, () => document.title)) === title, `is called ${await page.within(0, () => document.title)}`);
    const colours = () => page.within(0, () => getComputedStyle(document.body).backgroundColor);
    const light = await colours();
    // A touch, a pause with a call, another theme, larger letters: nothing breaks, and it is always there.
    await page.cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x: 180, y: 520, button: 'left', clickCount: 1 });
    await sleep(120);
    await page.cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 180, y: 520, button: 'left', clickCount: 1 });
    await sleep(900);
    await page.run(() => app.say(0, { say: 'pause' }));
    const alive = await page.run(() => app.count(0, 'alive'));
    await sleep(2300);
    must((await page.run(() => app.count(0, 'alive'))) - alive >= 2, 'is not heard in a pause');
    await page.run(() => {
      app.say(0, { say: 'theme', hello: { theme: { dark: true, main: '#FF5A5F' }, insets: [60, 0, 20, 0], letters: 1.6 } });
      app.say(0, { say: 'resume' });
    });
    await sleep(900);
    must((await colours()) !== light, 'does not change with the theme');
    const said = await page.run(() => app.phones[0].said.length);
    await sleep(1000);
    must(
      (await page.run(() => app.phones[0].said.filter((m) => m.type !== 'room').length)) - said < 30,
      'says more than the app hears',
    );
    must(!page.errors.length, `errors: ${page.errors.join(' / ')}`);
    must(
      !box.asked.some((it) => /\.(js|css|json|webp|png)$/.test(it) && !files[it.split('-1/')[1]]),
      'asks for a file that is not there',
    );
  } finally {
    await page.close();
    box.close();
  }
  const kb = Object.values(files).reduce((n, b) => n + b.length, 0) / 1024;
  console.log(`${name}: ${kb.toFixed(0)} KB, of which ${(code.length / 1024).toFixed(0)} are the program`);
}

try {
  for (const name of names) {
    if (only && name !== only) continue;
    // A world to begin from is what changes in `world`, and is tried where that one is.
    if (!existsSync(path.join(TEMPLATES, name, 'zwo.config.json'))) continue;
    const read = (file) => JSON.parse(readFileSync(path.join(TEMPLATES, name, file), 'utf8'));
    // The ones of engines have tests of their own, and so has the one that stands on our 3D kit (sdk/world and sdk/cli).
    if (read('zwo.config.json').build && !read('package.json').dependencies['@zwosocial/world']) await hold(name);
  }
} finally {
  await chrome.close();
  rmSync(dir, { recursive: true, force: true });
}
if (wrong.length) {
  console.error(wrong.join('\n'));
  process.exit(1);
}
