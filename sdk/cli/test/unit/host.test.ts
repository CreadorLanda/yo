import { afterAll, describe, expect, test } from 'bun:test';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { wordsOf } from '../../src/lang.ts';
import { openProject } from '../../src/project.ts';
import type { StudioState } from '../../src/studio/protocol.ts';
import { Studio } from '../../src/studio/studio.ts';

const w = wordsOf('en');
const dir = mkdtempSync(path.join(tmpdir(), 'zwo-studio-'));
cpSync(path.join(import.meta.dir, '../fixtures/dots'), dir, { recursive: true });
const studio = await Studio.open({ project: openProject(dir, '/', w), lang: 'en', w, clean: true });
afterAll(async () => {
  await studio.close();
  rmSync(dir, { recursive: true, force: true });
});
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const until = async (is: (s: StudioState) => unknown, ms = 4000) => {
  for (const end = Date.now() + ms; Date.now() < end; await wait(10)) if (is(studio.host.state)) return studio.host.state;
  throw new Error(`it never came to that: ${JSON.stringify(studio.host.state).slice(0, 400)}`);
};
/** A request with whatever headers, as somebody else's page or program could make one. */
const ask = (at: string, { method = 'GET', headers = {}, body = '' }: { method?: string; headers?: Record<string, string>; body?: string } = {}) =>
  new Promise<{ status: number; headers: Record<string, unknown>; text: string }>((yes, no) => {
    const u = new URL(at);
    const req = request({ host: '127.0.0.1', port: u.port, path: u.pathname + u.search, method, headers: { host: u.host, ...headers } }, (res) => {
      let text = '';
      res.on('data', (d) => (text += d)).on('end', () => yes({ status: res.statusCode!, headers: res.headers, text }));
    });
    req.on('error', no);
    req.end(body);
  });

describe('a project that is running', () => {
  test('is put together again on each save, breaks, and comes back when it is repaired', async () => {
    const file = path.join(dir, 'src/dot.ts');
    const was = readFileSync(file, 'utf8');
    const first = (await until((s) => s.round)).round!;
    writeFileSync(file, was.replace('18,', '19,'));
    const second = (await until((s) => s.round!.hash !== first.hash)).round!;
    expect(second.folder).not.toBe(first.folder);
    writeFileSync(file, was.replace('g.arc(', 'g.arc(('));
    const broken = await until((s) => s.problems.length);
    expect(broken.problems[0]).toMatchObject({ file: 'src/dot.ts', line: 6 });
    // The last one that worked is still there to be played.
    expect(broken.round).toEqual(second);
    writeFileSync(file, was);
    const back = await until((s) => !s.problems.length);
    expect(back.round!.hash).toBe(first.hash);
  });
  test('the server would say of it what is said here', async () => {
    const { findings, formats } = await until((s) => s.findings && s.formats, 15_000);
    expect(findings!.some((f) => f.rule.startsWith('manifest') && f.level === 'error' && /icon/.test(f.message.en))).toBe(true);
    expect(formats!.permissions.length).toBeGreaterThan(10);
    // What a library does is not blamed on a file that nobody here wrote.
    for (const f of findings!) expect(f.spot?.file ?? '').not.toContain('..');
  }, 20_000);
});

describe('who may ask it something', () => {
  const act = (headers: Record<string, string>) => ask(`${studio.host.url}do/export`, { method: 'POST', headers, body: '{}' });
  test('its own page', async () => {
    expect((await act({ 'x-zwo': 'studio', origin: new URL(studio.host.url).origin })).status).toBe(200);
    expect((await ask(studio.host.url)).status).toBe(200);
  });
  test('not another page of the same browser, nor a name that was made to point here', async () => {
    expect((await act({ 'x-zwo': 'studio', origin: 'https://example.com' })).status).toBe(403);
    expect((await act({ origin: new URL(studio.host.url).origin })).status).toBe(403);
    expect((await act({ 'x-zwo': 'studio', host: 'example.com' })).status).toBe(403);
    expect((await ask(studio.host.url, { headers: { host: `studio.example.com:${new URL(studio.host.url).port}` } })).status).toBe(403);
  });
  test('and it does only what is on its list', async () => {
    const own = { 'x-zwo': 'studio' };
    expect((await ask(`${studio.host.url}do/constructor`, { method: 'POST', headers: own })).status).toBe(404);
    expect((await ask(`${studio.host.url}../package.json`)).status).toBe(404);
    expect((await ask(`${studio.host.url}events`, { method: 'PUT', headers: own })).status).toBe(405);
  });
});

describe('the pages of the phones', () => {
  const at = (name: string) => `http://p1.localhost:${studio.host.state.pages}${studio.host.state.round!.folder}${name}`;
  test('come with every rule, from a host of their own', async () => {
    const page = await ask(at('index.html'));
    expect(page.status).toBe(200);
    expect(page.headers['content-security-policy']).toContain(
      `connect-src p1.localhost:${studio.host.state.pages}${studio.host.state.round!.folder}`,
    );
    expect(page.headers['content-security-policy']).toContain(`frame-ancestors ${studio.host.origins.join(' ')}`);
    expect(page.text).toContain('<script crossorigin src="main.js">');
  });
  test('only what is in the package, by its own name', async () => {
    expect((await ask(at('main.js'))).status).toBe(200);
    for (const bad of ['Main.js', '../../../../etc/passwd', '..%2f..%2fpackage.json', 'main.js.map', '%', ''])
      expect((await ask(at(bad))).status).toBe(404);
  });
  test('a piece of a file, as a phone asks for a sound', async () => {
    const whole = (await ask(at('main.js'))).text;
    const piece = async (range: string) => ask(at('main.js'), { headers: { range } });
    expect((await piece('bytes=10-19')).text).toBe(whole.slice(10, 20));
    expect((await piece('bytes=-5')).text).toBe(whole.slice(-5));
    expect((await piece(`bytes=${whole.length - 3}-`)).text).toBe(whole.slice(-3));
    expect((await piece('bytes=999999999-')).status).toBe(416);
    expect((await piece('bytes=a-b')).status).toBe(200);
  });
});

describe('a game that an engine exports', () => {
  test('is exported by its own command, and says what went wrong with it', async () => {
    const made = mkdtempSync(path.join(tmpdir(), 'zwo-run-'));
    mkdirSync(path.join(made, 'zwo'));
    writeFileSync(path.join(made, 'zwo.config.json'), '{ "run": "node make.mjs", "out": "build", "public": "zwo" }');
    writeFileSync(
      path.join(made, 'zwo/zwo-game.json'),
      '{ "format": "zwo.game", "version": 1, "id": "ao.exemplo.motor", "release": "1.0.0", "name": "Motor", "entry": "index.html" }',
    );
    writeFileSync(
      path.join(made, 'make.mjs'),
      "import { mkdirSync, writeFileSync } from 'node:fs';\nmkdirSync('build', { recursive: true });\nwriteFileSync('build/index.html', '<!doctype html><canvas></canvas>');\n",
    );
    const it = await Studio.open({ project: openProject(made, '/', w), lang: 'en', w, clean: true, still: true });
    try {
      expect(it.host.state.round).toBeNull();
      expect(await Promise.all([it.export(), it.export()])).toEqual([true, true]);
      expect(it.host.state).toMatchObject({ busy: false, problems: [], round: { entry: 'index.html', files: 2 } });
      writeFileSync(path.join(made, 'make.mjs'), "console.error('There is no engine here');\nprocess.exit(3);\n");
      expect(await it.export()).toBe(false);
      expect(it.host.state.problems).toEqual([
        { level: 'error', text: 'This ended with an error: node make.mjs', notes: ['There is no engine here'] },
      ]);
      // Something else is saved, and it is still so.
      await it.turn();
      expect(it.host.state.problems).toHaveLength(1);
      // The phones go on with the one that there was.
      expect(it.host.state.round).toBeTruthy();
    } finally {
      await it.close();
      rmSync(made, { recursive: true, force: true });
    }
  });
});
