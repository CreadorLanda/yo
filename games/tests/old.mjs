/**
 * Kalandula and Leba on a phone whose web view is too old for them. The rules of a closed page let WebAssembly run by a word that is
 * known since Chrome 97 and Safari 16, so the rules are given here without it, and without the two things of three.js that came
 * after 2020. Each has to say what to update, in both languages and with large letters, and go on as every game does. And the
 * mirror, which needs no physics, has to be drawn.
 *
 *   node tests/old.mjs
 */
import { createServer } from 'node:http';
import { pack } from '../build.mjs';
import { openChrome } from '../tools/chrome.mjs';
import { guarded, headers } from '../tools/closed.mjs';

const TYPES = { js: 'text/javascript', html: 'text/html; charset=utf-8' };
const HELLO = { theme: { dark: false, main: '#5B3DF5' }, insets: [24, 0, 0, 0], name: 'Nzinga', calm: false, letters: 1.6, store: {}, share: false, caps: [], start: { data: { look: '1.s4h3k0f1t0b2o1w0n7.5B3DF5.FFB90F' } } };
const PHONES = [
  ['kalandula', 'pt', 'Mozilla/5.0 (Linux; Android 11; wv) AppleWebKit/537.36 Chrome/83.0.4103.106 Mobile Safari/537.36', /Atualiza o Android System WebView na Play Store/],
  ['kalandula', 'en', 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148', /Update iOS in Settings/],
  ['leba', 'pt', 'Mozilla/5.0 (Linux; Android 11; wv) AppleWebKit/537.36 Chrome/83.0.4103.106 Mobile Safari/537.36', /Atualize o Android System WebView na Play Store/],
  ['leba', 'en', 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148', /Update iOS in Settings/],
  ['tombo', 'pt', 'Mozilla/5.0 (Linux; Android 11; wv) AppleWebKit/537.36 Chrome/83.0.4103.106 Mobile Safari/537.36', /Atualiza o Android System WebView na Play Store/],
  ['espelho', 'pt', 'Mozilla/5.0 (Linux; Android 11; wv) AppleWebKit/537.36 Chrome/83.0.4103.106 Mobile Safari/537.36', null],
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const standIn = (hello) => {
  delete window.FinalizationRegistry;
  delete window.WeakRef;
  window.says = [];
  window.ReactNativeWebView = {
    postMessage(raw) {
      const m = JSON.parse(raw);
      window.says.push(m.type ?? m.zwo);
      if (m.zwo === 'here') window.zwoHear({ zwo: 'hello', hello });
    },
  };
};
const chrome = await openChrome();
const wrong = [];
const must = (yes, what) => (console.log(`${yes ? 'ok ' : 'NOT'} ${what}`), yes || wrong.push(what));
try {
  for (const [id, lang, agent, words] of PHONES) {
    const { files } = await pack(id);
    const dir = `/g/${id}/0123456789abcdef/`;
    const server = createServer((req, res) => {
      const name = req.url.startsWith(dir) ? req.url.slice(dir.length) : '';
      if (!files[name]) return res.writeHead(404).end();
      const rules = headers(req.headers.host + dir);
      rules['content-security-policy'] = rules['content-security-policy'].replace(" 'wasm-unsafe-eval'", '');
      res.writeHead(200, { 'content-type': TYPES[name.split('.').pop()] ?? 'application/octet-stream', ...rules });
      res.end(name === 'index.html' ? guarded(files[name].toString()) : files[name]);
    });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const page = await chrome.page({ width: 360, height: 640, scale: 1.5 });
    const logged = [];
    page.on('Runtime.consoleAPICalled', (m) => ['error', 'warning'].includes(m.type) && logged.push(m.args.map((a) => a.value ?? a.description ?? '').join(' ')));
    await page.cmd('Network.setUserAgentOverride', { userAgent: agent });
    await page.cmd('Page.addScriptToEvaluateOnNewDocument', { source: `(${standIn})(${JSON.stringify({ ...HELLO, lang })})` });
    await page.go(`http://127.0.0.1:${server.address().port}${dir}index.html`);
    let painted = false;
    for (const end = Date.now() + 60000; !painted && Date.now() < end; await sleep(80)) painted = await page.run(() => window.says?.includes('painted'));
    must(painted, `${id}, ${lang}: the app takes its cover away`);
    const seen = await page.run(() => {
      const p = document.querySelector('[role=alert]');
      const r = p?.getBoundingClientRect();
      return { words: p?.textContent ?? '', fits: !p || (r.top >= 0 && r.bottom <= innerHeight && p.scrollWidth <= innerWidth && p.scrollHeight <= innerHeight) };
    });
    if (words) must(words.test(seen.words) && seen.fits, `${id}, ${lang}: it says what to update, and with large letters all of it is on the screen (${JSON.stringify(seen)})`);
    else must(!seen.words && (await page.run(() => !document.getElementById('sorry'))), `${id}: it is drawn, with no physics in it`);
    const alive = await page.run(() => window.says.filter((s) => s === 'alive').length);
    await sleep(2500);
    must((await page.run(() => window.says.filter((s) => s === 'alive').length)) > alive, `${id}, ${lang}: it is still heard`);
    const errors = [...page.errors, ...logged].filter((e) => !/wasm-unsafe-eval|WebAssembly|favicon/.test(e));
    must(!errors.length, `${id}, ${lang}: nothing is wrong ${errors.slice(0, 2).join(' / ').slice(0, 300)}`);
    await page.close();
    server.closeAllConnections();
    server.close();
  }
} finally {
  await chrome.close();
}
if (wrong.length) process.exit(1);
