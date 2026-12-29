/**
 * The mirror (espelho) as the app opens it, in the closed page: somebody makes their character, and the app is given
 * the look and the face. Also whoever wears the most that there is, who once did not fit; with keys and no finger;
 * on a small phone with large letters; and with less movement.
 *
 *   node tests/mirror.mjs [folder for pictures]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { pack } from '../build.mjs';
import { openChrome } from '../tools/chrome.mjs';
import { guarded, headers } from '../tools/closed.mjs';

const SHOTS = process.argv[2];
const DIR = '/g/espelho/0123456789abcdef/';
const TYPES = { js: 'text/javascript', html: 'text/html; charset=utf-8' };
const HELLO = { theme: { dark: false, main: '#5B3DF5' }, insets: [24, 0, 0, 0], name: 'Nzinga', lang: 'pt', calm: false, letters: 1, store: {}, share: false, caps: [], start: { data: { fresh: false, look: '1.s4h3k0f1t0b2o1w0n7g1.5B3DF5.FFB90F' } } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const standIn = (hello) => {
  const says = [];
  Object.assign(window, {
    says,
    ReactNativeWebView: {
      postMessage(raw) {
        const m = JSON.parse(raw);
        says.push(m);
        if (m.zwo === 'here') window.zwoHear({ zwo: 'hello', hello });
      },
    },
  });
  window.kept = (key) => says.findLast?.((m) => m.type === 'store' && m.key === key)?.value ?? says.filter((m) => m.type === 'store' && m.key === key).pop()?.value;
};

const { files } = await pack('espelho');
const server = createServer((req, res) => {
  const name = req.url.startsWith(DIR) ? req.url.slice(DIR.length) : '';
  if (!files[name]) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': TYPES[name.split('.').pop()] ?? 'application/octet-stream', ...headers(req.headers.host + DIR) });
  res.end(name === 'index.html' ? guarded(files[name].toString()) : files[name]);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const chrome = await openChrome();
const wrong = [];
const must = (yes, what) => {
  if (!yes) wrong.push(what);
  console.log(`${yes ? 'ok ' : 'NOT'} ${what}`);
};
const open = async (hello, size) => {
  const page = await chrome.page({ width: 360, height: 640, scale: 1.5, ...size });
  await page.cmd('Page.bringToFront');
  await page.cmd('Page.addScriptToEvaluateOnNewDocument', { source: `(${standIn})(${JSON.stringify({ ...HELLO, ...hello })})` });
  page.on('Runtime.consoleAPICalled', (e) => ['error', 'warning'].includes(e.type) && page.errors.push(e.args.map((a) => a.value ?? a.description).join(' ')));
  await page.go(`http://127.0.0.1:${server.address().port}${DIR}index.html`);
  page.until = async (what, ms, ...given) => {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(60)) if (await page.run(what, ...given)) return true;
    return false;
  };
  page.pick = (tab, name) =>
    page.run(
      async (tab, name) => {
        const one = (all, words) => [...document.querySelectorAll(all)].find((e) => (e.getAttribute('aria-label') || e.textContent).includes(words));
        one('[role=tab]', tab).click();
        one('[role=radio]', name).click();
        await new Promise((r) => setTimeout(r, 150));
        return one('[role=radio]', name).getAttribute('aria-checked') === 'true';
      },
      tab,
      name,
    );
  page.keep = async (name) => SHOTS && (mkdirSync(SHOTS, { recursive: true }), writeFileSync(path.join(SHOTS, `${name}.png`), await page.shot()));
  if (!(await page.until(() => window.says.some((m) => m.type === 'painted'), 60000))) throw new Error('The mirror never said that it was painted.');
  return page;
};
const drawn = () => {
  const box = document.getElementById('choices').getBoundingClientRect();
  const seen = [...document.querySelectorAll('.pick')].filter((e) => e.querySelector('canvas') && e.getBoundingClientRect().top < box.bottom);
  return seen.length > 2 && seen.every((e) => e.querySelector('canvas.there'));
};

try {
  const page = await open({});
  must(await page.until(drawn, 60000), 'every choice on the screen has its picture');
  must(await page.run(() => document.getElementById('undo').hidden), 'there is nothing to take back yet');
  // All that is large, one over the other.
  const all = [];
  for (const [tab, name] of [['Corpo', 'Pele: escura,'], ['Cabelo', 'Twists'], ['Na cabeça', 'Chapéu de palha'], ['De cima', 'Casaco'], ['De baixo', '9 de 10'], ['Sapatos', '5 de ']]) all.push(await page.pick(tab, name).catch((e) => e.message));
  must(all.every((it) => it === true), `each thing is chosen as it is touched (${all})`);
  must(await page.until(drawn, 60000), 'the pictures of whoever wears the most are made too');
  await page.keep('most');
  const label = await page.run(() => document.querySelector('[role=radio][aria-checked=true]').getAttribute('aria-label'));
  must(/^Sapatos: .+, 5 de \d+$/.test(label), `a choice says what it is and which of how many (${label})`);
  await page.run(() => document.getElementById('die').click());
  await page.run(() => document.getElementById('undo').click());
  await page.run(() => document.getElementById('done').click());
  must(await page.until(() => window.says.some((m) => m.type === 'exit'), 15000), 'and "Está bom" closes it');
  const kept = await page.run(() => [window.kept('look'), window.kept('face')?.slice(0, 15), window.kept('face')?.length]);
  must(/^1\.s1h11k\df\dt9b8o4w3n\d+g1\./.test(kept[0]), `what was made is kept, and the die was taken back (${kept[0]})`);
  must(/^data:image\/(webp|png)/.test(kept[1]) && kept[2] > 800 && kept[2] < 30000, `with their face (${kept[1]}, ${kept[2]} letters)`);
  must(!page.errors.length, `nothing went wrong ${page.errors.slice(0, 2).join(' / ')}`);
  await page.close();

  // Somebody who was never asked: it comes first, once, and what they had made stays.
  const asked = await open({ start: { data: { fresh: false, look: '1.s4h3k0f1t2b1o1w0n7.5B3DF5.FFB90F' } } });
  const seen = () => [document.getElementById('ask').hidden, getComputedStyle(document.getElementById('die')).display !== 'none', document.querySelectorAll('#answers button').length];
  must(JSON.stringify(await asked.run(seen)) === '[false,false,3]', 'what their character is comes first');
  await asked.keep('asked');
  await sleep(1500);
  must(await asked.run(() => !document.querySelector('canvas.there')), 'and nothing is drawn behind it');
  await asked.run(() => document.querySelectorAll('#answers button')[1].click());
  must((await asked.run(seen))[0], 'and is not asked again once it is said');
  await asked.run(() => document.getElementById('undo').click());
  must(!(await asked.run(seen))[0], 'going back is to be asked again');
  await asked.run(() => document.querySelectorAll('#answers button')[1].click());
  must(await asked.pick('Corpo', 'Género: Prefiro'), 'it can be changed later, among what is of the body');
  await asked.pick('Corpo', 'Género: Mulher');
  await asked.run(() => document.getElementById('done').click());
  must(await asked.until(() => window.says.some((m) => m.type === 'exit'), 15000), 'and it closes');
  must((await asked.run(() => window.kept('look'))) === '1.s4h3k0f1t2b1o1w0n7g2.5B3DF5.FFB90F', 'with all that they had made');
  must(!asked.errors.length, `nothing went wrong ${asked.errors.slice(0, 2).join(' / ')}`);
  await asked.close();

  // An app from before the question gives what is answered to every game: it is not asked there.
  const older = await open({ start: { data: { look: '1.s4h3k0f1t2b1o1w0n7.5B3DF5.FFB90F' } } });
  must((await older.run(seen))[0] && !(await older.run(() => document.getElementById('choices').textContent.includes('Prefiro'))), 'an older app is not asked who the character is');
  await older.close();

  // Without a finger, and with a character already there.
  const keys = await open({ start: { data: { look: '1.s3h12k1f3t2b6o2w7n4g3.0587AC.F6D56B' } }, calm: true });
  await keys.run(() => document.querySelector('[role=tab][aria-selected=true]').focus());
  const press = async (key) => {
    for (const type of ['keyDown', 'keyUp']) await keys.cmd('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: { ArrowRight: 39, Tab: 9 }[key] });
  };
  await press('ArrowRight');
  must((await keys.run(() => document.activeElement.textContent)) === 'Cabelo', 'the arrows go from one part to the next');
  await press('Tab');
  await press('ArrowRight');
  const on = await keys.run(() => [document.activeElement.getAttribute('aria-label'), document.activeElement.getAttribute('aria-checked')]);
  must(/^Cor do cabelo: .+, 3 de 8$/.test(on[0]) && on[1] === 'true', `and from one choice to the next, from the one that they had (${on})`);
  const began = Date.now();
  await keys.run(() => document.getElementById('done').click());
  must((await keys.until(() => window.says.some((m) => m.type === 'exit'), 10000)) && (await keys.run(() => window.kept('look'))).startsWith('1.s3h12k2'), `with less movement it closes at once (${Date.now() - began} ms)`);
  must(!keys.errors.length, `nothing went wrong ${keys.errors.slice(0, 2).join(' / ')}`);
  await keys.close();

  // The largest letters that the app gives, on a small phone, in the dark; and on its side.
  for (const [name, size] of [['large', {}], ['side', { width: 640, height: 360 }]]) {
    const large = await open({ letters: 1.6, theme: { dark: true, main: '#FF7A59' }, lang: 'en' }, size);
    await large.until(drawn, 60000);
    const out = await large.run(() => {
      const all = [...document.querySelectorAll('#done,#die,#tabs button:first-child')].filter((e) => {
        const r = e.getBoundingClientRect();
        return r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight || r.height < 44;
      });
      return [all.map((e) => e.id || e.textContent), document.getElementById('stage').clientHeight, document.getElementById('choices').clientHeight];
    });
    must(!out[0].length && out[1] >= 180 && out[2] >= 90, `${name}: everything can be reached, and both the person and the choices are seen (${JSON.stringify(out)})`);
    await large.keep(name);
    await large.close();
  }
} finally {
  await chrome.close();
  server.closeAllConnections();
  server.close();
}
if (wrong.length) {
  console.error(`\n${wrong.length} not as they should be.`);
  process.exit(1);
}
