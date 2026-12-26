/**
 * What whoever makes a game is told while it is tried (server, closed/probe.js):
 * its console, its errors, which rule stopped what, and its frames. In a real
 * browser and with the server's own pages, once in a page like the app's and once
 * as on a phone.
 *
 *   node tests/probe.mjs
 */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { openChrome } from '../tools/chrome.mjs';
import { flags, serve } from './creation.mjs';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** A game that prints everything there is, and breaks in every way it can. */
const game = `
const loop = { name: 'loop' }; loop.self = loop; loop.list = [loop, 1];
let touched = 0;
class Kite { constructor() { this.height = 3; } get secret() { touched++; return 1; } }
const lazy = Object.defineProperty({ a: 1 }, 'b', { get() { touched++; return 2; }, enumerable: true });
console.log('before the line', 1, true, null, undefined, 12n, Symbol('s'));
console.info(loop);
console.log(lazy, new Kite(), new Map([['a', { b: [1, 2] }]]), new Set([1]), new Float32Array(3), [1, 'two', [3, [4, [5]]]]);
console.log(document.body, document.createElement('canvas'), window, document, () => 1, function go() {}, new Date(0), /x/g, -0, NaN);
console.warn('%cPhaser%c v%d of %s', 'color:red', '', 4.7, 'x', { more: 1 });
console.error('it broke', new TypeError('no kite'));
console.debug('x'.repeat(9000));
console.assert(1 === 2, 'not the same');
console.assert(true, 'never said');
console.log(new Proxy({}, { ownKeys() { throw 1; }, getPrototypeOf() { throw 1; } }));
console.log('touched', touched);
JSON.stringify = () => 'broken by the game';
setTimeout(() => { throw new RangeError('thrown later'); }, 50);
Promise.reject(new Error('nobody was listening'));
fetch('https://other.example/x').catch(() => {});
try { localStorage.getItem('a'); } catch (e) { setTimeout(() => { throw e; }, 60); }
document.head.append(Object.assign(document.createElement('script'), { src: 'js/missing.js' }));
document.head.append(Object.assign(document.createElement('script'), { textContent: 'never()' }));
setTimeout(() => { for (let i = 0; i < 1000; i++) console.log('line', i); }, 1500);
const say = (m) => window.ReactNativeWebView ? window.ReactNativeWebView.postMessage(m) : parent.postMessage(JSON.parse(m), '*');
setTimeout(() => say('{"zwo":"here","v":1}'), 700);
`;
const files = { 'index.html': '<!doctype html><html lang="pt"><title>x</title><body id="all" class="a b"><script src="js/game.js"></script>', 'js/game.js': game };

/** Stands in for the app of the web: it answers to a game that is there, and keeps what comes on the line. */
const app = (url) =>
  `<!doctype html><title>The app</title><script>window.said = [];
addEventListener('message', (e) => {
  if (e.data?.zwo !== 'here') return void said.push({ outside: e.data });
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = (m) => said.push(JSON.parse(m.data));
  e.source.postMessage({ zwo: 'hello', hello: { lang: 'pt' } }, '*', [port2]);
});</script><iframe sandbox="allow-scripts" src="${url}" width="360" height="640"></iframe>`;

function check(said, where) {
  const logs = said.filter((m) => m.type === 'log');
  const find = (part) => logs.find((m) => m.text.includes(part));
  const has = (level, text, part = text) => {
    const m = find(part);
    assert.ok(m, `${where}: nobody said ${part}\n${logs.map((l) => l.text.slice(0, 200)).join('\n')}`);
    assert.equal(m.level, level, `${where}: ${part}`);
    assert.ok(m.text.includes(text), `${where}: ${m.text}, and not ${text}`);
    return m;
  };
  const first = has('log', 'before the line 1 true null undefined 12n Symbol(s)');
  // Where it was written, and nothing of whoever listened.
  assert.match(first.stack, /js\/game\.js:\d+:\d+/);
  assert.ok(!first.stack.includes('index.html'), `${where}: ${first.stack}`);
  has('info', "{ name: \"loop\", self: [circular], list: [[circular], 1] }", '"loop"');
  has('log', '{ a: 1, b: (…) } Kite { height: 3 } Map(1) { "a" => { b: [1, 2] } } Set(1) { 1 } Float32Array(3) [0, 0, 0] [1, "two", [3, [4, [… 1]]]]', 'Kite');
  has('log', '<body#all.a.b> <canvas> window #document ƒ () ƒ go() 1970-01-01T00:00:00.000Z /x/g -0 NaN', '<canvas>');
  has('warn', 'Phaser v4 of x { more: 1 }', 'Phaser');
  assert.match(has('error', 'it broke TypeError: no kite', 'it broke').stack, /TypeError: no kite\n/);
  const long = has('debug', 'xxxx');
  assert.ok(long.text.length <= 4097 && long.text.endsWith('…'), `${where}: ${long.text.length} letters`);
  has('error', 'Assertion failed: not the same', 'Assertion failed');
  assert.ok(!find('never said'), `${where}: it said what was true`);
  // Looking at a value must not run the game.
  has('log', 'touched 0', 'touched');
  assert.match(has('error', 'thrown later').stack, /game\.js/);
  has('error', 'Uma promessa falhou: Error: nobody was listening', 'nobody was listening');
  has('error', 'O jogo quis falar com other.example, e a página não deixou', 'other.example');
  has('error', 'Não se conseguiu abrir js/missing.js', 'missing.js');
  has('error', 'não correu. Põe-no num ficheiro .js', 'Um script posto na página');
  has('error', 'usa zwo.storage', 'zwo.storage');
  const lines = logs.filter((m) => /^line \d+$/.test(m.text));
  assert.ok(lines.length > 100 && lines.length <= 200, `${where}: ${lines.length} lines of a flood`);
  has('warn', 'linhas por mostrar');
  const frames = said.filter((m) => m.type === 'frames');
  assert.ok(frames.length >= 2, `${where}: ${frames.length} times how it runs`);
  for (const f of frames) assert.ok(f.fps > 0 && f.fps < 250 && f.worst > 0 && Number.isInteger(f.long) && (f.memory === undefined || f.memory > 0), `${where}: ${JSON.stringify(f)}`);
  assert.ok(!said.some((m) => m.outside), `${where}: something was said to the page around it: ${JSON.stringify(said.find((m) => m.outside))}`);
}

let url = '';
const around = createServer((_, res) => res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(app(url)));
await new Promise((r) => around.listen(0, '127.0.0.1', r));
const at = `http://127.0.0.1:${around.address().port}`;
const server = await serve(files, { app: at, probe: true, heard: () => {} });
url = `http://localhost:${server.port}${server.dir}index.html`;
const chrome = await openChrome([...flags(server.https), '--accept-lang=pt-AO']);
try {
  const web = await chrome.page();
  void web.go(at);
  await wait(4500);
  check(await web.run(() => window.said), 'in a browser');

  const phone = await chrome.page();
  await phone.cmd('Page.addScriptToEvaluateOnNewDocument', {
    source: "window.said = []; window.ReactNativeWebView = { postMessage: (m) => window.said.push(JSON.parse(m)) }",
  });
  void phone.go(url);
  await wait(4500);
  check((await phone.run(() => window.said)).filter((m) => !m.zwo), 'on a phone');
  console.log('Whoever makes a game hears all of it.');
} finally {
  await chrome.close();
  server.close();
  around.closeAllConnections();
  around.close();
}
