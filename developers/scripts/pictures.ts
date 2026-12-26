/**
 * Takes the pictures of the portal from the real thing, in light and dark and in both
 * languages: the mods of the pages, on the phone of the Studio, and the Studio itself.
 * What is on a picture is what the code beside it draws.
 *
 *   bun scripts/pictures.ts               all of them
 *   bun scripts/pictures.ts split ui-     the ones whose name begins like this
 *   bun scripts/pictures.ts --check       says which are missing, and takes none
 *
 * It needs the command line built ("node build.mjs" in sdk/cli) and a Chrome.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';

import { openChrome } from '../../games/tools/chrome.mjs';
import { creationBlocks, LANGS, PAGES, pagesIn, REPO, ROOT, type Lang } from './blocks';
import { MODS, type Shot } from './pictures.mods';
import { makeProject, openStudio, STUDIO, studioWith } from './pictures.studio';
import { bringPackages, CLI, projectsOf, WORK, writeProject, ZWO } from './projects';

const OUT = join(ROOT, 'static/img/creations');
const SIZES = join(ROOT, 'src/pictures.json');
const PORT = Number(process.env.PICTURES_PORT ?? 58810);
const SCHEMES = ['light', 'dark'] as const;
const EVENING = Date.parse('2026-12-25T19:42:00Z');
type Scheme = (typeof SCHEMES)[number];

const args = process.argv.slice(2);
const only = args.filter((a) => !a.startsWith('--'));
const wanted = (name: string) => !only.length || only.some((o) => name.startsWith(o));

/** Every picture that a page asks for. */
const asked = new Set(LANGS.flatMap((lang) => pagesIn(PAGES[lang]).flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/<(?:Phone|Seen|Shot)\s+name="([^"]+)"/g)].map((m) => m[1]))));
if (args.includes('--check')) {
  const missing = [...asked].flatMap((name) => LANGS.flatMap((lang) => SCHEMES.map((s) => `${name}.${lang}.${s}.webp`))).filter((f) => !existsSync(join(OUT, f)));
  const left = existsSync(OUT) ? readdirSync(OUT).filter((f) => !asked.has(f.split('.')[0])) : [];
  if (missing.length) console.error(`Missing: ${missing.join(', ')}. Run "bun run pictures".`);
  if (left.length) console.error(`On no page: ${left.join(', ')}.`);
  if (!missing.length && !left.length) console.log(`${asked.size} pictures, each in light and dark and in ${LANGS.join(' and ')}`);
  process.exit(missing.length || left.length ? 1 : 0);
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
mkdirSync(OUT, { recursive: true });
const sizes: Record<string, [number, number]> = existsSync(SIZES) ? (JSON.parse(readFileSync(SIZES, 'utf8')) as typeof sizes) : {};
function keep(name: string, lang: Lang, scheme: Scheme, data: Buffer, size: [number, number]): void {
  writeFileSync(join(OUT, `${name}.${lang}.${scheme}.webp`), data);
  if (lang === 'en' && scheme === 'light') sizes[name] = size;
  console.log(`${name}.${lang}.${scheme}  ${Math.round(data.length / 1024)} KB`);
}

// ---- The mods of the pages, built as their author would.

function build(folder: string): void {
  const { status, stdout, stderr } = spawnSync('node', [ZWO, 'build', '--json'], { cwd: folder, encoding: 'utf8' });
  if (status) throw new Error(`${folder} does not build:\n${stdout}${stderr}`);
}

/** What stands beside its picture (`<Seen>`) becomes a page of one mod: a command for each. */
function writeSeen(lang: Lang): string | null {
  const all: { name: string; before: string; text: string }[] = [];
  const blocks = creationBlocks(lang);
  for (const file of pagesIn(join(PAGES[lang], 'creations'))) {
    const lines = readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, i) => {
      const name = /^<Seen\s+name="([^"]+)"/.exec(line)?.[1];
      if (!name) return;
      const b = blocks.find((it) => join(REPO, it.file) === file && it.line > i);
      if (!b) throw new Error(`${file}:${i + 1}: there is no code in this`);
      all.push({ name, before: b.before, text: b.text });
    });
  }
  if (!all.length) return null;
  const folder = join(WORK, lang, 'seen');
  const template = join(CLI, 'templates/mod-screen');
  mkdirSync(join(folder, 'src'), { recursive: true });
  for (const it of ['tsconfig.json', 'zwo.config.json', 'public']) cpSync(join(template, it), join(folder, it), { recursive: true });
  mkdirSync(join(folder, 'public/resources'), { recursive: true });
  // The picture that a page shows is the cover of the first template, cut to what matters.
  spawnSync('convert', [join(CLI, 'templates/canvas/public/cover.webp'), '-gravity', 'center', '-crop', '100%x32%+0+0', '+repage', '-quality', '82', join(folder, 'public/resources/kites.webp')]);
  const manifest = join(folder, 'public/zwo-mod.json');
  writeFileSync(manifest, JSON.stringify({ ...(JSON.parse(readFileSync(manifest, 'utf8').replace('{{id}}', 'ao.exemplo.seen').replace('{{name}}', 'Zwo')) as object), resources: 'resources/' }));
  const imports = [...new Set(all.flatMap((it) => it.before.split('\n').filter((l) => l.startsWith('import'))))].join('\n');
  const said = all.map(({ name, text }) => `chat.commands.register('${name}', ({ chat: here }) => here.openScreen(() => (<View label="picture" style={{ padding: 16 }}>\n${text}\n</View>)));`);
  writeFileSync(join(folder, 'src/main.tsx'), `import { chat } from '@zwosocial/mod/chat';\n${imports}\n${said.join('\n')}\n`);
  return folder;
}

const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm', '.ttf': 'font/ttf', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json' };
/** Around the phone: gives it what it asks for, and what it shares comes back in its order, as from the server. */
const HOST = `<!doctype html><meta charset="utf-8"><style>body{margin:0}iframe{border:0;display:block;width:100vw;height:100vh}</style><body><script>
let phone, me, seq;
window.tell = (m) => phone.contentWindow.postMessage(m, '*');
window.begin = (load) => new Promise((done, no) => {
  me = load.place.me;
  seq = load.shared.length;
  phone = document.createElement('iframe');
  phone.src = '/phone/mod-phone.html';
  addEventListener('message', ({ data: m }) => {
    if (m.say === 'ready') tell(load);
    else if (m.say === 'up') done();
    else if (m.say === 'over') no(new Error('The mod was stopped: ' + m.why + ' ' + m.detail));
    else if (m.say === 'log') console.error(m.level + ': ' + m.text);
    else if (m.say === 'shared') tell({ do: 'shared', list: [{ ...m.entry, seq: ++seq, at: Date.now(), by: me }] });
  });
  document.body.append(phone);
  setTimeout(() => no(new Error('The mod did not start')), 15000);
});
</script>`;

const server = createServer((req, res) => {
  const at = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
  if (at === '/') return void res.setHeader('content-type', 'text/html').end(HOST);
  if (at === '/favicon.ico') return void res.writeHead(204).end();
  const file = join(WORK, at);
  if (!file.startsWith(WORK) || !existsSync(file) || !statSync(file).isFile()) return void res.writeHead(404).end();
  res.setHeader('content-type', TYPES[extname(file)] ?? 'application/octet-stream').end(readFileSync(file));
});

/** A phone with one mod, driven as a person would. */
async function phoneWith(chrome: Awaited<ReturnType<typeof openChrome>>, { folder, lang, dark, size }: { folder: string; lang: Lang; dark: boolean; size: [number, number] }, shot: Pick<Shot, 'people' | 'chat' | 'messages' | 'shared' | 'me'> = {}) {
  const page = await chrome.page({ width: size[0], height: size[1], scale: 2, touch: false });
  await page.cmd('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  // Always the same evening in Luanda, so that the same code gives the same picture.
  await page.cmd('Emulation.setTimezoneOverride', { timezoneId: 'Africa/Luanda' });
  await page.cmd('Emulation.setLocaleOverride', { locale: lang === 'pt' ? 'pt_PT' : 'en_GB' });
  await page.cmd('Page.addScriptToEvaluateOnNewDocument', { source: `{ const ahead = ${EVENING} - Date.now(); const now = Date.now.bind(Date); Date.now = () => now() + ahead; }` });
  await page.go(`http://localhost:${PORT}/`);
  const manifest = JSON.parse(readFileSync(join(folder, 'dist/zwo-mod.json'), 'utf8')) as { id: string; name: string; release: string; permissions: string[]; icon: string };
  const at = folder.slice(WORK.length);
  const resources = join(folder, 'dist/resources');
  const files = Object.fromEntries((existsSync(resources) ? readdirSync(resources) : []).map((f) => [f, [800, 500]]));
  const people = (shot.people ?? ['Yara', 'Kiala', 'Nzinga', 'Ndalu']).map((name) => ({ id: name.toUpperCase(), name }));
  const me = (shot.me ?? people[0].name).toUpperCase();
  const now = EVENING;
  const load = {
    do: 'load',
    script: { id: manifest.id, release: manifest.release, name: manifest.name, icon: `${at}/dist/${manifest.icon}`, source: readFileSync(join(folder, 'dist/main.js'), 'utf8'), files, at: `${at}/dist/resources/`, permissions: manifest.permissions, kept: {} },
    look: { theme: 'official-default', dark, lang, letters: 1, calm: true },
    place: { chat: { id: 'chat', kind: people.length > 2 ? 'group' : 'direct', name: shot.chat ?? 'Bairro' }, me, people },
    allowed: Object.fromEntries(manifest.permissions.map((p) => [p, true])),
    messages: (shot.messages?.[lang] ?? []).map(([from, text], i) => ({ id: `m${i}`, from: from.toUpperCase(), text, at: now - (20 - i) * 60_000 })),
    shared: (shot.shared ?? []).map((e, i) => ({ x: [], ...e, k: `k${i}`, by: e.by.toUpperCase(), seq: i + 1, at: now - 60_000 })),
  };
  const said: string[] = [];
  page.on('Runtime.consoleAPICalled', ({ args: words }: { args: { value?: unknown }[] }) => void said.push(words.map((w) => String(w.value)).join(' ')));
  await page.run((it: object) => (window as unknown as { begin(m: object): Promise<void> }).begin(it), load);
  await wait(250);

  /** Where something is, by its label or its words, inside the phone. */
  const find = (what: string, last = false) =>
    page.run((words: string, final: boolean) => {
      const d = document.querySelector('iframe')!.contentDocument!;
      const all = [...d.querySelectorAll<HTMLElement>('[role=button],[role=menuitem],[role=radio],[role=adjustable],[role=switch],button,input,textarea,[aria-label]')].filter((e) => e.getBoundingClientRect().width > 0);
      const says = (e: HTMLElement) => (e.getAttribute('aria-label') || e.getAttribute('placeholder') || e.innerText || '').trim();
      const those = all.filter((e) => says(e) === words);
      const it = (final ? those.at(-1) : those[0]) ?? all.find((e) => says(e).includes(words));
      if (!it) throw new Error(`There is no "${words}". There is: ${all.map(says).filter(Boolean).join(' | ').slice(0, 400)}`);
      const r = it.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    }, what, last);
  const click = async (x: number, y: number) => {
    for (const type of ['mousePressed', 'mouseReleased']) await page.cmd('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    await wait(260);
  };
  let n = 0;
  const tell = async (m: object) => {
    await page.run((it: object) => (window as unknown as { tell(m: object): void }).tell(it), m);
    await wait(320);
  };
  return {
    page,
    lang,
    /** What the mod wrote in its console. On a picture of the portal there is nothing. */
    said,
    wait,
    command: (name: string, words = '') => tell({ do: 'command', name, words }),
    button: (id = 'button-1') => tell({ do: 'press', button: id }),
    /** Somebody else sent this. */
    message: (from: string, m: { id?: string; text: string; type?: string; data?: unknown }) => tell({ do: 'message', message: { id: `x${++n}`, from: from.toUpperCase(), at: EVENING, ...m } }),
    /** What the others did with something that the chat shares. */
    shared: (list: { n: string; a: string; x?: unknown[]; by: string }[]) => tell({ do: 'shared', list: list.map((e) => ({ x: [], ...e, by: e.by.toUpperCase(), k: `x${++n}`, seq: 1000 + n, at: EVENING })) }),
    async tap(what: string, how: { last?: boolean; at?: [number, number] } = {}) {
      const r = await find(what, how.last);
      const [px, py] = how.at ?? [0.5, 0.5];
      await click(r.x + r.width * px, r.y + r.height * py);
    },
    async write(what: string, text: string) {
      const r = await find(what);
      await click(r.x + r.width / 2, r.y + r.height / 2);
      await page.cmd('Input.insertText', { text });
      await wait(120);
    },
    async drag(what: string, points: [number, number][]) {
      const r = await find(what);
      const at = points.map(([x, y]) => [r.x + r.width * x, r.y + r.height * y] as const);
      await page.cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x: at[0][0], y: at[0][1], button: 'left', buttons: 1, clickCount: 1 });
      for (const [x, y] of at.slice(1)) {
        await page.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'left', buttons: 1 });
        await wait(16);
      }
      await page.cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x: at.at(-1)![0], y: at.at(-1)![1], button: 'left', clickCount: 1 });
      await wait(260);
    },
    async shot(clip?: { x: number; y: number; width: number; height: number }): Promise<{ data: Buffer; size: [number, number] }> {
      // The line that blinks where somebody writes is there on one picture and not on the next.
      await page.run(() => (document.querySelector('iframe')!.contentDocument!.activeElement as HTMLElement | null)?.blur());
      await wait(200);
      const box = clip ?? { x: 0, y: 0, width: size[0], height: size[1] };
      const { data } = (await page.cmd('Page.captureScreenshot', { format: 'webp', quality: 82, clip: { ...box, scale: 1 } })) as { data: string };
      return { data: Buffer.from(data, 'base64'), size: [Math.round(box.width * 2), Math.round(box.height * 2)] };
    },
    find,
  };
}
export type Phone = Awaited<ReturnType<typeof phoneWith>>;

// A game is in a page of another address, and Chrome would draw it apart, at another size than the rest of the picture.
const chrome = await openChrome(['--disable-site-isolation-trials', '--disable-features=IsolateOrigins,site-per-process,IsolateSandboxedIframes']);
await new Promise<void>((r) => server.listen(PORT, r));
try {
  bringPackages();
  const made = spawnSync('node', [join(CLI, 'studio/mod-phone/build.mjs'), join(WORK, 'phone')], { encoding: 'utf8' });
  if (made.status) throw new Error(`The phone of the Studio does not build:\n${made.stderr}`);

  for (const lang of LANGS) {
    const those = MODS.filter((it) => wanted(it.name));
    const projects = projectsOf(lang);
    for (const project of new Set(those.map((it) => `${it.page} ${it.project}`))) {
      const p = projects.find((it) => `${it.page} ${it.name}` === project);
      if (!p) throw new Error(`There is no project "${project}" in ${lang}`);
      writeProject(p);
      build(p.folder);
      for (const it of those.filter((s) => `${s.page} ${s.project}` === project))
        for (const scheme of SCHEMES) {
          const phone = await phoneWith(chrome, { folder: p.folder, lang, dark: scheme === 'dark', size: it.size ?? [360, 560] }, it);
          await it.does(phone).catch(async (e: unknown) => {
            writeFileSync(join(WORK, 'failed.webp'), (await phone.shot()).data);
            throw new Error(`${it.name}, ${lang}, ${scheme}: ${(e as Error).message}\n${phone.said.join('\n')}\n${phone.page.errors.join('\n')}\nWhat there was to see is in ${join(WORK, 'failed.webp')}`);
          });
          const { data, size } = await phone.shot(it.clip);
          keep(it.name, lang, scheme, data, size);
          if (phone.page.errors.length || phone.said.length) throw new Error(`${it.name}: ${[...phone.page.errors, ...phone.said].slice(0, 3).join('\n')}`);
          await phone.page.close();
        }
    }

    // The Studio: each picture from a project that nobody touched yet.
    for (const it of STUDIO.filter((s) => wanted(s.name)))
      for (const scheme of SCHEMES) {
        const dev = await openStudio(makeProject(lang, it.template, it.called), lang);
        try {
          const studio = await studioWith(chrome, lang, scheme === 'dark');
          await it.does(studio).catch(async (e: unknown) => {
            writeFileSync(join(WORK, 'failed.webp'), (await studio.shot()).data);
            throw new Error(`${it.name}, ${lang}, ${scheme}: ${(e as Error).message}\nWhat there was to see is in ${join(WORK, 'failed.webp')}`);
          });
          const { data, size } = await studio.shot(it.clip);
          keep(it.name, lang, scheme, data, size);
          await studio.page.close();
        } finally {
          dev.kill();
          await new Promise((r) => dev.once('exit', r));
        }
      }

    const seen = [...asked].filter((name) => name.startsWith('ui-') && wanted(name));
    const folder = seen.length ? writeSeen(lang) : null;
    if (!folder) continue;
    build(folder);
    for (const scheme of SCHEMES)
      for (const name of seen) {
        const phone = await phoneWith(chrome, { folder, lang, dark: scheme === 'dark', size: [300, 700] });
        await phone.command(name);
        await phone.wait(300);
        const r = await phone.find('picture');
        const { data, size } = await phone.shot({ x: 0, y: r.y, width: 300, height: Math.ceil(r.height) });
        keep(name, lang, scheme, data, size);
        await phone.page.close();
      }
  }
} finally {
  await chrome.close();
  server.close();
  writeFileSync(SIZES, `${JSON.stringify(Object.fromEntries(Object.entries(sizes).filter(([n]) => asked.has(n)).sort(([a], [b]) => a.localeCompare(b))), null, 2)}\n`);
}
