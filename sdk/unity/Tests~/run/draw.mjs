/**
 * Draws what the game drew on Fake.cs, so that it can be looked at without a Unity:
 *
 *   dotnet run --project . -- stories.json /tmp/film && node draw.mjs /tmp/film
 *
 * The icon and the cover of the template are two of those pictures: `node draw.mjs /tmp/film --keep`.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { openChrome } from '../../../../games/tools/chrome.mjs';

const [folder, keep] = process.argv.slice(2);
const { pictures, film } = JSON.parse(readFileSync(path.join(folder, 'film.json'), 'utf8'));
const template = path.join(import.meta.dirname, '../../../cli/templates/unity/zwo');
const KEPT = {
  icon: { at: [395, 945], side: 236, to: [512, 512] },
  cover: { to: [720, 1560] },
};
const chrome = await openChrome();
try {
  const page = await chrome.page({ width: 400, height: 400, scale: 1, touch: false });
  await page.go('about:blank');
  await page.run((pictures) => {
    // Unity counts the lines of a picture from below.
    const masks = pictures.map(({ wide, high, alpha }) => {
      const it = new OffscreenCanvas(wide, high);
      const pen = it.getContext('2d');
      const dots = pen.createImageData(wide, high);
      atob(alpha)
        .split('')
        .forEach((a, i) =>
          dots.data.set([255, 255, 255, a.charCodeAt(0)], ((high - 1 - Math.floor(i / wide)) * wide + (i % wide)) * 4),
        );
      pen.putImageData(dots, 0, 0);
      return it;
    });
    const tinted = {};
    window.tint = (n, color) => {
      const key = `${n} ${color}`;
      if (!tinted[key]) {
        tinted[key] = new OffscreenCanvas(masks[n].width, masks[n].height);
        const pen = tinted[key].getContext('2d');
        pen.drawImage(masks[n], 0, 0);
        pen.globalCompositeOperation = 'source-in';
        pen.fillStyle = color;
        pen.fillRect(0, 0, masks[n].width, masks[n].height);
      }
      return tinted[key];
    };
  }, pictures);
  for (const shot of film) {
    const kept = KEPT[shot.name];
    const data = await page.run(
      (shot, kept) => {
        const it = Object.assign(document.createElement('canvas'), { width: shot.wide, height: shot.high });
        const pen = it.getContext('2d');
        const unit = shot.high / shot.size / 2;
        pen.imageSmoothingQuality = 'high';
        pen.fillStyle = shot.ground;
        pen.fillRect(0, 0, shot.wide, shot.high);
        for (const [kind, ...given] of shot.drawn) {
          if (kind === 'sprite') {
            const [n, x, y, turn, wide, high, color] = given;
            pen.setTransform(1, 0, 0, 1, shot.wide / 2 + x * unit, shot.high / 2 - y * unit);
            pen.rotate(-turn);
            pen.drawImage(tint(n, color), (-wide * unit) / 2, (-high * unit) / 2, wide * unit, high * unit);
            pen.resetTransform();
          } else if (kept) continue;
          else if (kind === 'gui') pen.drawImage(tint(given[0], given[5]), ...given.slice(1, 5));
          else {
            const [x, y, wide, high, text, size, color, middle] = given;
            Object.assign(pen, {
              fillStyle: color,
              font: `700 ${size}px "Liberation Sans", Arial, sans-serif`,
              textAlign: 'center',
              textBaseline: middle ? 'middle' : 'top',
            });
            const lines = [''];
            for (const word of text.split(' ')) {
              if (pen.measureText(`${lines[lines.length - 1]} ${word}`).width > wide) lines.push(word);
              else lines[lines.length - 1] = `${lines[lines.length - 1]} ${word}`.trim();
            }
            lines.forEach((line, i) => pen.fillText(line, x + wide / 2, middle ? y + high / 2 : y + i * size * 1.25));
          }
        }
        if (!kept) return it.toDataURL('image/png').split(',')[1];
        const [w, h] = kept.to;
        const cut = Object.assign(document.createElement('canvas'), { width: w, height: h });
        const [x, y, wide, high] = kept.at
          ? [kept.at[0] - kept.side / 2, kept.at[1] - kept.side / 2, kept.side, kept.side]
          : [0, 0, shot.wide, shot.high];
        Object.assign(cut.getContext('2d'), { imageSmoothingQuality: 'high' }).drawImage(it, x, y, wide, high, 0, 0, w, h);
        return cut.toDataURL('image/webp', 0.86).split(',')[1];
      },
      shot,
      kept ?? null,
    );
    if (!kept) writeFileSync(path.join(folder, `${shot.name.replaceAll(' ', '-')}.png`), Buffer.from(data, 'base64'));
    else writeFileSync(path.join(keep === '--keep' ? template : folder, `${shot.name}.webp`), Buffer.from(data, 'base64'));
  }
} finally {
  await chrome.close();
}
