import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import type { openChrome } from '../../games/tools/chrome.mjs';
import type { Lang } from './blocks';
import { WORK, ZWO } from './projects';

/** The Studio, driven as whoever makes something would drive it: by what is written on its buttons. */
type Chrome = Awaited<ReturnType<typeof openChrome>>;
type Both = Record<Lang, string>;
export type Studio = Awaited<ReturnType<typeof studioWith>>;
export type StudioShot = { name: string; template: string; called: Both; clip?: { x: number; y: number; width: number; height: number }; does: (s: Studio) => Promise<void> };

const SIZE = { width: 1280, height: 760 };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const b = (en: string, pt: string): Both => ({ en, pt });

const intoWorld = async (s: Studio) => {
  await s.tap(b('World', 'Mundo'));
  await s.there('.w-tile');
  // The light of the world, its shadows and its grass come one after the other.
  await wait(7000);
};
/** Puts a piece in a place of the picture, chooses it and goes near. */
async function put(s: Studio, piece: string, x: number, y: number) {
  await s.click(...(await s.at(`[data-piece="${piece}"]`)));
  await s.click(x, y);
  await s.key('Escape');
  await s.click(x, y - 3);
  await s.key('f');
  await wait(2500);
}
const COINS = { template: 'world-coins', called: b('Coin bay', 'Baía das moedas') };
const ISLAND = { template: 'world', called: b('My island', 'Minha ilha') };

export const STUDIO: readonly StudioShot[] = [
  { ...ISLAND, name: 'studio-game', does: () => wait(9000) },
  {
    ...ISLAND,
    name: 'world-first',
    async does(s) {
      await intoWorld(s);
    },
  },
  {
    ...ISLAND,
    name: 'world-card',
    async does(s) {
      await intoWorld(s);
      await put(s, 'pad.spring', 620, 500);
      await s.click(...(await s.at('.num')));
      await s.there('input.num');
      await s.type('12');
      await s.key('Enter');
      await wait(900);
      if (!(await s.page.run(() => document.querySelector('.num')?.textContent?.startsWith('12')))) throw new Error('The 12 did not go in');
    },
  },
  {
    ...ISLAND,
    name: 'world-does',
    async does(s) {
      await intoWorld(s);
      await put(s, 'pad.round', 560, 490);
      await s.tap(b('Do more', 'Fazer mais'));
      await s.tap(b('Goes and comes', 'Vai e vem'));
      await wait(900);
    },
  },
  {
    ...ISLAND,
    name: 'world-more',
    clip: { x: 430, y: 0, width: 850, height: 560 },
    async does(s) {
      await intoWorld(s);
      await put(s, 'pad.round', 560, 490);
      await s.tap(b('Do more', 'Fazer mais'));
      await s.over(600, 700);
      await wait(400);
    },
  },
  {
    ...ISLAND,
    name: 'world-ground',
    async does(s) {
      await intoWorld(s);
      await s.key('2');
      // The brush works at each picture, and without a graphics card there are few of them: all its strength, and a long time.
      await s.page.run(() => document.querySelectorAll<HTMLElement>('.w-drawer input[type=range], .w-drawer [role=slider]')[1]?.focus());
      await s.key('End');
      await s.hold(850, 560, 30_000);
      await wait(1500);
    },
  },
  {
    ...ISLAND,
    name: 'world-air',
    async does(s) {
      await intoWorld(s);
      await s.key('3');
      await wait(3500);
      await s.tap(b('Night', 'Noite'));
      await s.over(760, 400);
      await wait(12_000);
    },
  },
  {
    ...COINS,
    name: 'world-rules',
    async does(s) {
      await intoWorld(s);
      await s.key('4');
      await wait(900);
    },
  },
  {
    ...COINS,
    name: 'world-rules-more',
    clip: { x: 0, y: 0, width: 760, height: 760 },
    async does(s) {
      await intoWorld(s);
      await s.key('4');
      await s.tap(b('Lives', 'Vidas'));
      await s.tap(b('Teams', 'Equipas'));
      await s.over(900, 400);
      await wait(900);
    },
  },
  {
    name: 'world-rules-none',
    template: 'world-village',
    called: b('My village', 'Minha aldeia'),
    async does(s) {
      await intoWorld(s);
      await s.key('4');
      await wait(900);
    },
  },
  {
    ...ISLAND,
    name: 'world-begins',
    async does(s) {
      await intoWorld(s);
      await s.click(...(await s.at('.w-strip button')));
      await s.tap(b('New world', 'Mundo novo'));
      await wait(1500);
    },
  },
  {
    name: 'studio-mod',
    template: 'mod-command',
    called: b('Dice', 'Dados'),
    async does(s) {
      // Yara throws the dice, says yes to what the app asks, and Kiluanji answers.
      await s.write(220, 602, '/dado 3d6');
      await s.click(296, 590);
      await wait(1500);
      await s.write(620, 602, s.lang === 'pt' ? 'Agora eu' : 'My turn');
      await s.write(620, 602, '/dado 2d6');
      await s.click(683, 590);
      await wait(2500);
      await s.tap(b('The mod', 'O mod'));
      await wait(1200);
    },
  },
  { name: 'studio-theme', template: 'theme', called: b('Mango tree', 'Mangueira'), does: () => wait(3000) },
  { name: 'studio-filter', template: 'filter-frame', called: b('Woven', 'Tecido'), does: () => wait(6000) },
];

const PORT = 58812;
/** A project just as `zwo new` leaves it, with the packages that lie beside it. */
export function makeProject(lang: Lang, template: string, called: Both): string {
  // Each time in a place of its own: the Studio remembers how the phones of a folder were left.
  const folder = join(WORK, lang, `studio-${template}-${Date.now()}`);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(join(WORK, lang), { recursive: true });
  const made = spawnSync('node', [ZWO, 'new', template, '--name', called[lang], '--in', folder, '--no-open', '--no-install', '--lang', lang], { cwd: join(WORK, lang), encoding: 'utf8' });
  if (made.status || !existsSync(folder)) throw new Error(`"zwo new ${template}" failed:\n${made.stdout}${made.stderr}`);
  return folder;
}
export async function openStudio(folder: string, lang: Lang): Promise<ChildProcess> {
  const dev = spawn('node', [ZWO, 'dev', folder, '--no-open', '--port', String(PORT), '--lang', lang], { stdio: ['ignore', 'pipe', 'pipe'] });
  let said = '';
  for (const from of [dev.stdout!, dev.stderr!]) from.on('data', (part: Buffer) => (said += part.toString()));
  for (let i = 0; i < 100; i++) {
    if (await fetch(`http://localhost:${PORT}/`).then((r) => r.ok, () => false)) {
      // Built once, so that a phone does not begin with nothing to show.
      await wait(2500);
      return dev;
    }
    if (dev.exitCode !== null) break;
    await wait(200);
  }
  dev.kill();
  throw new Error(`The Studio did not open:\n${said}`);
}

export async function studioWith(chrome: Chrome, lang: Lang, dark: boolean) {
  const page = await chrome.page({ ...SIZE, scale: 1.5, touch: false });
  await page.cmd('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }] });
  await page.cmd('Emulation.setLocaleOverride', { locale: lang === 'pt' ? 'pt_PT' : 'en_GB' });
  await page.go(`http://localhost:${PORT}/`);
  for (let i = 0; i < 100 && !(await page.run(() => document.querySelectorAll('button').length > 8)); i++) await wait(200);
  await wait(1500);
  const mouse = (type: string, x: number, y: number, more: object = {}) => page.cmd('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, ...more });
  const s = {
    page,
    lang,
    /** Where it is, once it stands still: a card goes along with the thing that it is about. */
    async at(selector: string): Promise<[number, number]> {
      let was = '';
      for (let i = 0; i < 60; i++) {
        const it = (await page.run((q: string) => {
          const e = document.querySelector(q);
          e?.scrollIntoView({ block: 'nearest' });
          const r = e?.getBoundingClientRect();
          return r ? [r.x + r.width / 2, r.y + r.height / 2] : null;
        }, selector)) as [number, number] | null;
        if (it && String(it) === was) return it;
        was = String(it);
        await wait(400);
      }
      throw new Error(`There is no ${selector}, or it never stands still`);
    },
    async there(selector: string) {
      for (let i = 0; i < 100; i++) {
        if (await page.run((q: string) => !!document.querySelector(q), selector)) return;
        await wait(200);
      }
      throw new Error(`${selector} did not come`);
    },
    over: (x: number, y: number) => mouse('mouseMoved', x, y, { button: 'none' }),
    async click(x: number, y: number) {
      await s.over(x, y);
      await mouse('mousePressed', x, y);
      await mouse('mouseReleased', x, y);
      await wait(300);
    },
    async hold(x: number, y: number, ms: number) {
      await s.over(x, y);
      await mouse('mousePressed', x, y, { buttons: 1 });
      await wait(ms);
      await mouse('mouseReleased', x, y);
    },
    async tap(words: Both) {
      const said = words[lang];
      let was = '';
      for (let i = 0; i < 40; i++) {
        const it = (await page.run((t: string) => {
          const all = [...document.querySelectorAll<HTMLElement>('button,[role=tab],[role=option],[role=menuitem],a,summary')].filter((e) => e.getBoundingClientRect().width > 0);
          const says = (e: HTMLElement) => (e.innerText || e.getAttribute('aria-label') || '').trim();
          const e = all.find((x) => says(x) === t) ?? all.find((x) => says(x).includes(t));
          if (!e) return all.map(says).filter(Boolean).join(' | ').slice(0, 800);
          const r = e.getBoundingClientRect();
          return [r.x + r.width / 2, r.y + r.height / 2];
        }, said)) as string | [number, number];
        if (typeof it !== 'string' && String(it) === was) return s.click(...it);
        was = String(it);
        await wait(300);
      }
      throw new Error(`There is no "${said}". There is: ${was}`);
    },
    async key(key: string) {
      const code = /^\d$/.test(key) ? `Digit${key}` : /^[a-z]$/.test(key) ? `Key${key.toUpperCase()}` : key;
      const m = { key, code, windowsVirtualKeyCode: key.length === 1 ? key.toUpperCase().charCodeAt(0) : { Enter: 13, End: 35 }[key] ?? 27 };
      await page.cmd('Input.dispatchKeyEvent', { type: key.length === 1 ? 'keyDown' : 'rawKeyDown', ...m });
      await page.cmd('Input.dispatchKeyEvent', { type: 'keyUp', ...m });
      await wait(250);
    },
    /** In the box of a phone: the place, the words, and Enter. */
    async write(x: number, y: number, text: string) {
      await s.click(x, y);
      await page.cmd('Input.insertText', { text });
      await wait(200);
      await s.key('Enter');
      await wait(900);
    },
    type: (text: string) => page.cmd('Input.insertText', { text }),
    async shot(clip?: StudioShot['clip']): Promise<{ data: Buffer; size: [number, number] }> {
      const box = clip ?? { x: 0, y: 0, ...SIZE };
      const { data } = (await page.cmd('Page.captureScreenshot', { format: 'webp', quality: 80, clip: { ...box, scale: 1 } })) as { data: string };
      return { data: Buffer.from(data, 'base64'), size: [Math.round(box.width * 1.5), Math.round(box.height * 1.5)] };
    },
  };
  return s;
}
