import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { Browser } from './chrome/browser.ts';
import { editJson } from './json.ts';
import type { Lang, Words } from './lang.ts';
import { Play } from './play/play.ts';
import type { Project } from './project.ts';
import type { Finding, Kind, Manifest } from './types.ts';

/** What the page of the gallery takes an icon in, and asks of a cover (contract, 1.5). */
const ICON = 512;
const COVER = { w: 1080, h: 2340 };
/** An iPhone has the shape of a cover. */
const TALL = 'iphone';
/** From its first picture a game takes a moment to look as it does when it is played. */
const SETTLES = 1500;

export type Mended = { file: string; how: string };

/**
 * Repairs what needs no taste: the size of an icon, and a cover where there is
 * none. It writes beside the manifest, in the files of the author, and never in
 * what a build makes.
 */
export async function mend({
  project,
  kind,
  manifest,
  findings,
  lang,
  w,
}: {
  project: Project;
  kind: Kind;
  manifest: Manifest | null;
  findings: readonly Finding[];
  lang: Lang;
  w: Words;
}): Promise<Mended[]> {
  const home = path.dirname(project.manifest);
  const done: Mended[] = [];
  const has = (rule: string) => findings.some((f) => f.rule === rule);
  const name = (field: 'icon' | 'cover') => (typeof manifest?.[field] === 'string' ? manifest[field] : '');
  const within = (file: string) => !path.relative(project.root, path.resolve(home, file)).startsWith('..');
  const say = (field: string, value: string) => writeFileSync(project.manifest, editJson(readFileSync(project.manifest, 'utf8'), [field], value));

  const icon = path.resolve(home, name('icon'));
  if (has('picture.icon') && name('icon') && within(icon) && existsSync(icon)) {
    const png = await squared(readFileSync(icon));
    if (png) {
      const file = name('icon').replace(/\.\w+$/, '.png');
      writeFileSync(path.resolve(home, file), png);
      if (file !== name('icon')) say('icon', file);
      done.push({ file, how: w.check.mended.icon(ICON) });
    }
  }
  // A cover for each theme is drawn by a hand.
  const cover = name('cover') || 'cover.webp';
  const lacks = !name('cover') ? findings.some((f) => /(^|\.)cover$/.test(f.rule)) : !existsSync(path.resolve(home, cover));
  if (kind === 'game' && lacks && within(cover) && !cover.includes('{')) {
    const file = cover.replace(/\.\w+$/, '.webp');
    writeFileSync(path.resolve(home, file), await photograph(project, lang, w));
    if (file !== name('cover')) say('cover', file);
    done.push({ file, how: w.check.mended.cover });
  }
  return done;
}

/** The picture in the middle of a square, whole, with nothing around it. Null for what no browser reads as a picture. */
async function squared(picture: Uint8Array): Promise<Buffer | null> {
  const browser = await Browser.open({ size: { width: 400, height: 300 } });
  try {
    const tab = await browser.page({ width: 400, height: 300 });
    const made = (await tab.value(`(async () => {
      const bytes = Uint8Array.from(atob(${JSON.stringify(Buffer.from(picture).toString('base64'))}), (c) => c.charCodeAt(0));
      const it = await createImageBitmap(new Blob([bytes])).catch(() => null);
      if (!it) return null;
      const c = Object.assign(document.createElement('canvas'), { width: ${ICON}, height: ${ICON} });
      const g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      const k = ${ICON} / Math.max(it.width, it.height);
      g.drawImage(it, (${ICON} - it.width * k) / 2, (${ICON} - it.height * k) / 2, it.width * k, it.height * k);
      return c.toDataURL('image/png').split(',')[1];
    })()`)) as string | null;
    return made === null ? null : Buffer.from(made, 'base64');
  } finally {
    await browser.close();
  }
}

/** The game as it is a moment after it opened, without anything of the app over it. */
async function photograph(project: Project, lang: Lang, w: Words): Promise<Buffer> {
  const play = await Play.open({ project, lang, w, still: true });
  try {
    const [player] = await play.players(1, { device: TALL, room: false });
    await play.tab.value(
      `document.head.append(Object.assign(document.createElement('style'), { textContent: '.strip, .camera, .home-line { display: none !important } .phone-screen { border-radius: 0 !important }' })), 0`,
    );
    await new Promise((r) => setTimeout(r, SETTLES));
    const { x, y, width } = await play.page.where(player.id);
    // The shape of a cover to the point, from the top of the screen.
    return await play.tab.shot({ clip: { x, y, width, height: (width * COVER.h) / COVER.w, scale: COVER.w / width }, format: 'webp', quality: 86 });
  } finally {
    await play.close();
  }
}
