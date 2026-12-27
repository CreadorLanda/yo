/**
 * The picture of each game for its card, once for each colour a theme can have:
 *
 *   node covers.mjs            all of them
 *   node covers.mjs papagaio   one game
 *
 * A picture is made by the game itself, so it always looks like what opens. The
 * app picks the one closest to the person's theme (mobile/data/web-games/model.ts):
 * twelve hues, 30 degrees apart, and one for a theme without colour. A game that
 * is the same in all of them says so in its manifest, with one name, and has one.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { GAMES } from './build.mjs';
import { serve } from './dev.mjs';
import { labToRgb, lch } from './sdk/color.ts';
import { openChrome } from './tools/chrome.mjs';

/** The first one is the violet of the house. */
const HUES = Array.from({ length: 12 }, (_, k) => [String(k), labToRgb(lch(0.58, 0.15, (285 + 30 * k) % 360))]);
const hex = (rgb) =>
  rgb
    .map((v) =>
      Math.round(v * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
const W = 540;
const H = 1170;

const chrome = await openChrome();
try {
  for (const id of process.argv[2] ? [process.argv[2]] : GAMES) {
    // A game made with the kit of worlds has its picture posed in a file of its own.
    const posed = existsSync(path.join(import.meta.dirname, id, 'cover.ts'));
    const site = await serve(id, 0, posed ? 'cover.ts' : undefined);
    const dir = path.join(import.meta.dirname, id, 'covers');
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir);
    let all = 0;
    const one = !JSON.parse(readFileSync(path.join(import.meta.dirname, id, 'zwo-game.json'), 'utf8')).cover.includes('{');
    for (const dark of one ? [true] : [false, true])
      for (const [name, rgb] of one ? HUES.slice(0, 1) : [...HUES, ['n', dark ? [1, 1, 1] : [0.09, 0.09, 0.09]]]) {
        const page = await chrome.page({ width: 390, height: 845, scale: 2 });
        await page.go(`${site.url}?cover&theme=${dark ? 'dark' : 'light'}&color=${hex(rgb)}`);
        const url = await page.run(
          async (w, h) => {
            while (document.documentElement.dataset.at !== 'cover') await new Promise((r) => setTimeout(r, 30));
            // What was drawn can only be read in the picture in which it was drawn.
            await new Promise((r) => requestAnimationFrame(r));
            const c = Object.assign(document.createElement('canvas'), { width: w, height: h }),
              g = c.getContext('2d');
            g.imageSmoothingQuality = 'high';
            g.drawImage(document.querySelector('canvas'), 0, 0, w, h);
            return c.toDataURL('image/webp', 0.76);
          },
          W,
          H,
        );
        const bytes = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
        all += bytes.length;
        writeFileSync(path.join(dir, one ? 'cover.webp' : `cover-${name}-${dark ? 'dark' : 'light'}.webp`), bytes);
        await page.close();
      }
    if (posed) {
      const page = await chrome.page({ width: 512, height: 512, scale: 1 });
      await page.go(`${site.url}?cover&icon&theme=light&color=${hex(HUES[0][1])}`);
      const url = await page.run(async () => {
        while (document.documentElement.dataset.at !== 'cover') await new Promise((r) => setTimeout(r, 30));
        await new Promise((r) => requestAnimationFrame(r));
        return document.querySelector('canvas').toDataURL('image/webp', 0.86);
      });
      writeFileSync(path.join(dir, 'icon.webp'), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
      await page.close();
    }
    console.log(`${id}: ${(all / 1024).toFixed(0)} KB`);
    site.close();
  }
} finally {
  await chrome.close();
}
