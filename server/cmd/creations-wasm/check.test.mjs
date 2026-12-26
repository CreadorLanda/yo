// What the command line runs is what the server runs. Called by wasm_test.go with
// the folder where build.sh left its two files.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { deflateSync } from 'node:zlib';

const from = path.resolve(process.argv[2]);
await import(path.join(from, 'wasm_exec.js'));
const go = new Go();
const { instance } = await WebAssembly.instantiate(readFileSync(path.join(from, 'check.wasm')), go.importObject);
void go.run(instance);

const sha = (b) => createHash('sha256').update(b).digest('hex');
const crc = (b) => {
  let c = ~0;
  for (const x of b) for (let k = 0, v = ((c ^= x), 0); k < 8; k++, v) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  return ~c >>> 0;
};
const png = (w, h) => {
  const part = (type, data) => {
    const b = Buffer.concat([Buffer.alloc(4), Buffer.from(type), data, Buffer.alloc(4)]);
    b.writeUInt32BE(data.length, 0);
    b.writeUInt32BE(crc(b.subarray(4, -4)), b.length - 4);
    return b;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head[8] = 8;
  return Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), part('IHDR', head), part('IDAT', deflateSync(Buffer.alloc((w + 1) * h))), part('IEND', Buffer.alloc(0))]);
};

const manifest = {
  format: 'zwo.game', version: 1, id: 'ao.exemplo.corrida', release: '1.0.0', name: 'Corrida',
  about: { pt: 'Chega primeiro.', en: 'Be first.' }, category: 'racing', icon: 'icon.png', entry: 'index.html',
  orientation: 'portrait', cover: 'cover.png', permissions: ['storage'], network: [], age_rating: '4+', locales: ['pt', 'en'],
};
const pack = (change = {}) => ({
  'zwo-game.json': JSON.stringify(manifest), 'index.html': '<!doctype html><script src="game.js"></script>', 'game.js': 'go()',
  'icon.png': png(256, 256), 'cover.png': png(540, 1170), ...change,
});
let read = 0;
const files = (of, known = false) =>
  Object.entries(of).map(([name, body]) => {
    const bytes = new Uint8Array(Buffer.from(body));
    return { path: name, size: bytes.length, read: () => (read++, bytes), ...(known && { sha256: sha(bytes) }) };
  });
const check = (kind, list, options) => JSON.parse(zwoCheck(kind, list, options));

const good = check(null, files(pack()));
assert.deepEqual(good.findings, []);
assert.equal(good.kind, 'game');
assert.equal(good.manifest.name, 'Corrida');
const lines = Object.entries(pack())
  .map(([name, body]) => [name, Buffer.from(body)])
  .sort(([a], [b]) => (a < b ? -1 : 1))
  .map(([name, b]) => `${name}\0${b.length}\0${sha(b)}\n`);
assert.equal(good.hash, sha(lines.join('')));
assert.equal(good.files.length, 5);

// With the hashes given, the same answer.
assert.deepEqual(check('game', files(pack(), true)), good);

const bad = check('game', files(pack({ 'game.js': 'a()\nfetch("https://www.google-analytics.com/x")' })));
assert.equal(bad.findings[0].rule, 'code.tracker');
assert.equal(bad.findings[0].line, 2);
assert.match(bad.findings[0].message.pt, /Google Analytics/);

// What only testers may have is an error on its way to the gallery, and a warning before that.
const mod = {
  'zwo-mod.json': JSON.stringify({
    format: 'zwo.mod', version: 1, id: 'ao.exemplo.abanar', release: '1.0.0', name: 'Abanar', about: { pt: 'Abana.', en: 'Shakes.' }, category: 'fun', icon: 'icon.png',
    script: { entry: 'main.js' }, dependencies: [{ module: '@zwosocial/mod/canvas', version: '0.3.0' }], permissions: ['chat.effects'], network: [], age_rating: '4+', locales: ['pt', 'en'],
  }),
  'main.js': 'go()', 'icon.png': png(256, 256),
};
for (const [options, level] of [[undefined, 'warning'], [{ public: true }, 'error']])
  assert.deepEqual(check('mod', files(mod), options).findings.map((f) => [f.rule, f.level]), [['module.experimental', level]]);

// A file may weigh tens of megabytes, and there is one at a time in memory.
const big = check('game', [...files(pack()), ...[1, 2, 3].map((n) => ({ path: `big${n}.pck`, size: 30 << 20, read: () => new Uint8Array(30 << 20) }))]);
assert.equal(big.findings.filter((f) => f.level === 'error').length, 0);
const memory = instance.exports.mem.buffer.byteLength >> 20;
assert.ok(memory < 160, `it took ${memory} MB`);

// Whatever goes wrong comes back as words, and the next check still runs.
assert.match(check('game', [{ path: 'a.js', size: 1, read: () => { throw new Error('no such file'); } }, ...files(pack())]).error, /no such file/);
assert.match(check('game', [{ path: 'a.js', size: 1, read: () => 'x' }, ...files(pack())]).error, /Uint8Array/);
assert.match(check('boat', []).error, /boat/);
assert.match(check('game', 'x').error, /list of files/);
assert.equal(check('game', []).findings[0].rule, 'manifest.missing');
const team = pack({ 'zwo-game.json': JSON.stringify({ ...manifest, id: 'zwo.corrida' }) });
assert.equal(check(null, files(team)).findings[0].rule, 'manifest.id');
assert.deepEqual(check(null, files(team), { team: true }).findings, []);

const formats = JSON.parse(zwoFormats());
assert.deepEqual(formats.ages, ['4+', '9+', '13+', '16+']);
assert.equal(formats.limits.game.all, 120 << 20);
assert.ok(formats.categories.mod.includes('messages') && formats.files.game.includes('.pck') && formats.permissions.length > 10);

// A page goes out here as it does there: with what runs first, and a policy that lets it.
const serve = (name, html, o) => JSON.parse(zwoPage(name, html && new Uint8Array(Buffer.from(html)), { dir: 'localhost:1/g/x/y/', ...o }));
const own = '<!doctype html><script>begin()</script><script src="game.js"></script>';
const page = serve('index.html', own, { apps: ['http://localhost:2'], network: ['api.exemplo.ao'], more: ['studio()'] });
const policy = page.headers['Content-Security-Policy'];
const quoted = (script) => `'sha256-${createHash('sha256').update(script).digest('base64')}'`;
assert.match(page.rules, /^[0-9a-f]{16}$/);
assert.ok(page.html.indexOf('RTCPeerConnection') < page.html.indexOf('studio()') && page.html.indexOf('studio()') < page.html.indexOf('begin()'));
for (const part of ['connect-src localhost:1/g/x/y/ https://api.exemplo.ao wss://api.exemplo.ao;', quoted('begin()'), quoted('studio()'), 'frame-ancestors http://localhost:2'])
  assert.ok(policy.includes(part), `${part} is not in ${policy}`);
assert.notEqual(page.rules, serve('index.html', own, { apps: ['http://localhost:2'], probe: true }).rules);
assert.match(serve('index.html', own, { probe: true }).html, /securitypolicyviolation/);
const drawing = serve('a.svg', null, {});
assert.equal(drawing.headers['Content-Type'], 'image/svg+xml');
assert.ok(!drawing.headers['Content-Security-Policy'].includes('allow-scripts') && drawing.html === undefined);
assert.match(serve('index.html', undefined, {}).error, /Uint8Array/);
console.log('the check of the command line is the one of the server');
process.exit(0);
