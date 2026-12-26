/**
 * The page of a Unity build and Plugins/WebGL/zwo.jslib, in the closed page of the server, with two phones. There is no Unity
 * here: a small program made by Emscripten calls the library as the C# of the package does, and a few lines stand in for
 * the loader that Unity writes.
 *
 *   EMCC=/path/to/emcc node page.mjs      the version that Unity 6 has is 3.1.38
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { openChrome } from '../../../../games/tools/chrome.mjs';
import { bench } from '../../../games/tests/bench/bench.mjs';

const here = import.meta.dirname;
const page_ = path.join(here, '../../WebGLTemplates~/Zwo');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const wrong = [];
const must = (yes, what) => {
  if (yes) return;
  wrong.push(what);
  console.error(what);
};
const until = async (ask, ms = 30000) => {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(50)) if (await ask()) return true;
  return false;
};

/** What Unity puts in the page of a template: each {{{ }}} is JavaScript, with these names to use. */
const NAMES = {
  PRODUCT_NAME: 'O Jogo "D’Ela"',
  COMPANY_NAME: 'Nzinga & Filhos',
  PRODUCT_VERSION: '1.0',
  LOADER_FILENAME: 'build.loader.js',
  DATA_FILENAME: 'build.data',
  FRAMEWORK_FILENAME: 'build.framework.js',
  CODE_FILENAME: 'build.wasm',
};
const fill = (html) =>
  html.replace(/\{\{\{(.+?)\}\}\}/gs, (_, code) =>
    new Function(...Object.keys(NAMES), `return ${code}`)(...Object.values(NAMES)),
  );

/** In the shape of Unity's own: it asks for the three files, says how much of them came, and starts the program. */
const LOADER = `function createUnityInstance(canvas, config, onProgress) {
  return new Promise(function (done, no) {
    var script = document.createElement('script');
    script.src = config.frameworkUrl;
    script.onerror = function () { no(new Error('Failed to load ' + script.src)); };
    script.onload = function () {
      onProgress(0.5);
      fetch(config.dataUrl).then(function () {
        return unityFramework({ canvas: canvas, locateFile: function () { return config.codeUrl; } });
      }).then(function (it) { onProgress(1); done(it); }, no);
    };
    document.body.appendChild(script);
  });
}`;

const dir = mkdtempSync(path.join(tmpdir(), 'zwo-unity-'));
const chrome = await openChrome(['--site-per-process']);
try {
  const words = [
    '-O2',
    '-sMODULARIZE=1',
    '-sEXPORT_NAME=unityFramework',
    '-sEXPORTED_FUNCTIONS=_main,_malloc,_free',
    '-sENVIRONMENT=web',
  ];
  const library = path.join(here, '../../Runtime/Plugins/WebGL/zwo.jslib');
  execFileSync(
    process.env.EMCC ?? 'emcc',
    [path.join(here, 'calls.c'), '--js-library', library, ...words, '-o', path.join(dir, 'out.js')],
    { stdio: 'inherit' },
  );
  const files = {
    ...Object.fromEntries(readdirSync(page_).map((name) => [name, readFileSync(path.join(page_, name))])),
    'Build/build.loader.js': Buffer.from(LOADER),
    'Build/build.framework.js': readFileSync(path.join(dir, 'out.js')),
    'Build/build.wasm': readFileSync(path.join(dir, 'out.wasm')),
    'Build/build.data': Buffer.alloc(2048),
    'zwo-game.json': Buffer.from(
      JSON.stringify({ permissions: ['profile.basic', 'rooms', 'storage', 'share'], players: { max: 8 } }),
    ),
  };
  files['index.html'] = Buffer.from(fill(files['index.html'].toString()));

  const at = await bench({ files, phones: 2 });
  const page = await chrome.page({ width: 760, height: 660, scale: 0, touch: false });
  await page.go(at.app);
  must(await until(() => page.run(() => app.phones.every((p) => p.said.some((m) => m.type === 'painted')))), 'it never paints');
  const noted = (i, what) =>
    page.within(i, (what) => (window.noted ?? []).filter(([kind]) => kind === what).map(([, text]) => text), what);
  must(await until(async () => (await noted(0, 'heard')).some((t) => t.includes('"room"'))), 'C hears of no room');
  const broken = async () => [
    ...page.errors,
    ...(await page.run(() => app.phones.flatMap((p) => p.errors.map((e) => e.message)))),
  ];
  if (wrong.length)
    throw new Error(`it does not begin: ${(await broken()).join('\n')} ${await page.within(0, () => document.body.innerText)}`);
  const [look] = await noted(0, 'look');
  must(
    JSON.parse(look).inApp === true && JSON.parse(look).insets.top === 48 && /^#/.test(JSON.parse(look).theme.ground),
    `look: ${look}`,
  );
  must(/^can 1 1, keep 1, pixels \d/.test((await noted(0, 'said'))[0]), `said: ${await noted(0, 'said')}`);
  must(
    (await noted(0, 'heard')).some((t) => JSON.parse(t).id === 1 && JSON.parse(t).value.name === 'Nzinga'),
    'who plays does not come',
  );
  must(
    await until(async () => (await noted(1, 'heard')).some((t) => t.includes('["mine"') && t.includes(',2.5]'))),
    'what one phone sets does not get to the other',
  );
  must(
    (await noted(1, 'heard')).some((t) => t.includes('"ção"') && t.includes('✓')),
    'letters with accents do not travel',
  );
  must(
    await until(() => page.run(() => app.phones[0].box.level?.n === 4 && (app.phones[0].box.gone ?? null) === null)),
    'nothing is kept',
  );
  const said = await page.run(() => app.phones[0].said.map((m) => m.type));
  must(
    said.includes('haptic') && said.includes('progress') && said.indexOf('progress') < said.indexOf('painted'),
    `said ${said}`,
  );
  must(
    await page.within(0, () => !document.querySelector('.zwo-opens') && document.title === 'O Jogo "D’Ela"'),
    'the loading screen stays, or the name is another',
  );
  await page.run(() => app.say(0, { say: 'pause' }));
  must(await until(async () => (await noted(0, 'heard')).some((t) => JSON.parse(t).say === 'pause')), 'a pause is not heard');
  const broke = await broken();
  must(!broke.length, `errors: ${broke.join('\n')}`);
  await page.close();
  at.close();
} finally {
  await chrome.close();
  rmSync(dir, { recursive: true, force: true });
}
if (wrong.length) process.exit(1);
console.log('The page and the library of Unity do their part in the closed page, with two phones.');
