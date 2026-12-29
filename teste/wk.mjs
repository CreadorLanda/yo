import { webkit, devices } from 'playwright'; import { execSync } from 'node:child_process';
const { serve } = await import(process.argv[2] + '/games/dev.mjs');
const mem = () => execSync("ps axo rss,comm | grep -iE 'webkit' | grep -v grep || true").toString().trim().split('\n').map((l) => { const [r, ...c] = l.trim().split(/\s+/); return `${c.join(' ').split('/').pop().replace('com.apple.WebKit.', '')}=${Math.round(r / 1024)}`; }).join(' ');
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), limit = (p, ms) => Promise.race([p.catch((e) => 'ERRO ' + e.message.slice(0, 200)), wait(ms).then(() => 'PARADO')]);
const T0 = Date.now();
for (const id of ['trumuno', 'leba', 'tombo', 'papagaio', 'kalandula']) {
  const s = await serve(id), b = await webkit.launch(), c = await b.newContext({ ...devices['iPhone 13 Pro'] }), p = await c.newPage();
  p.on('pageerror', (e) => console.log(id, 'PAGEERR', e.message.slice(0, 300))); p.on('crash', () => console.log(id, 'CRASH')); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(id, m.type(), m.text().slice(0, 200)));
  const t = Date.now(); console.log(id, 'abre', await limit(p.goto(s.url + '?lang=pt&top=44' + (id === 'trumuno' ? '&n=6&cut' : '')).then(() => 'ok'), 60000));
  await limit(p.waitForFunction(() => window.t || document.querySelector('canvas'), null, { timeout: 60000 }), 65000); if (id === 'trumuno' || id === 'leba') console.log(id, 'pronto', await limit(p.waitForFunction(() => window.t, null, { timeout: 90000 }).then(() => 'ok'), 95000));
  await wait(5000); console.log(id, 'ms', Date.now() - t, mem()); console.log(id, await limit(p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); return g ? g.getParameter(g.RENDERER) : 'sem webgl2'; }), 9000));
  if (id === 'trumuno') for (const side of [-1, 1, -1, 1]) {
    console.log('jogada', side, await limit(p.evaluate((side) => { const { t } = window; t.m.trick = true; t.m.play(t.makePath(t.m.ball.p.clone(), new t.Vector3(2.2 * side, 0.3, 0), t.arc(3 * side), 22, 'shot')); return 'ok'; }, side), 9000));
    for (let i = 0; i < 9; i++) { await wait(700); console.log(await limit(p.evaluate(() => { const { t } = window, m = t.shown; return [document.querySelector('[data-at]').dataset.at, m.phase, m.t.toFixed(2), 'dive', m.keeper?.dive?.t?.toFixed(2), 'tempo', t.view.film.time.toFixed(2), 'fps', t.sharp.fps, 'nit', t.sharp.now.toFixed(2)].join(' '); }), 6000)); }
    console.log(mem()); }
  if (id === 'leba') { console.log('corre', await limit(p.evaluate(() => { const { t } = window; t.begin(); return 'ok'; }), 9000)); for (let i = 0; i < 10; i++) { await wait(5000); console.log(await limit(p.evaluate(() => { const { t } = window; t.want.gear = 'D'; t.want.gas = 1; return [document.documentElement.dataset.at, t.race.time.toFixed(1), 'v', t.race.me.fwd.toFixed(1), 'graus', t.film.grade.points].join(' '); }), 8000), mem()); } }
  await limit(b.close(), 9000); s.close(); console.log('---', Math.round((Date.now() - T0) / 1000), 's');
}
process.exit(0);
