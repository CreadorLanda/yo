// Draws the icons of the mods from their SVG, with the Chrome of games/tools: node mods/tools/icons.mjs
import { readdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openChrome } from '../../games/tools/chrome.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SIZE = 512;
const chrome = await openChrome();
try {
  for (const name of readdirSync(ROOT)) {
    const svg = path.join(ROOT, name, 'icon.svg');
    if (!existsSync(svg)) continue;
    const page = await chrome.page({ width: SIZE, height: SIZE, scale: 1, touch: false });
    await page.go(`data:text/html,<style>*{margin:0}</style>${encodeURIComponent(readFileSync(svg, 'utf8'))}`);
    const { data } = await page.cmd('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: SIZE, height: SIZE, scale: 1 } });
    writeFileSync(path.join(ROOT, name, 'public/icon.png'), Buffer.from(data, 'base64'));
    console.log(name);
  }
} finally {
  await chrome.close();
}
