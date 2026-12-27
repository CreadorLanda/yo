// Draws the icons of our mods and of the templates from their SVG, with the Chrome of games/tools:
// node mods/tools/icons.mjs
import { readdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openChrome } from '../../games/tools/chrome.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODS = path.join(HERE, '..');
const TEMPLATES = path.join(HERE, '../../sdk/cli/templates');
/** Each drawing, and the folder of the package that it is for. */
const ALL = [
  ...readdirSync(MODS).map((name) => [path.join(MODS, name, 'icon.svg'), path.join(MODS, name, 'public')]),
  ...readdirSync(path.join(HERE, 'icons')).map((file) => [path.join(HERE, 'icons', file), path.join(TEMPLATES, path.basename(file, '.svg'), 'public')]),
];
const SIZE = 512;
const chrome = await openChrome();
try {
  for (const [svg, to] of ALL) {
    if (!existsSync(svg)) continue;
    const page = await chrome.page({ width: SIZE, height: SIZE, scale: 1, touch: false });
    await page.go(`data:text/html,<style>*{margin:0}</style>${encodeURIComponent(readFileSync(svg, 'utf8'))}`);
    const { data } = await page.cmd('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: SIZE, height: SIZE, scale: 1 } });
    writeFileSync(path.join(to, 'icon.png'), Buffer.from(data, 'base64'));
    console.log(path.relative(process.cwd(), to));
  }
} finally {
  await chrome.close();
}
