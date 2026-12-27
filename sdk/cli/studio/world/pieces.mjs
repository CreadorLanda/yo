/**
 * Draws every piece of the kit, side by side in one picture, for the shelf of the editor to be full from the first moment.
 *
 *   node studio/world/pieces.mjs          after a piece of the kit changed how it looks
 *
 * It writes `pieces.webp` and `pieces.json`, which says who is where.
 */
import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { openChrome } from '../../../../games/tools/chrome.mjs';

const here = import.meta.dirname;
const world = path.join(here, '../../../world');
const ACROSS = 12;

const { outputFiles } = await build({
  stdin: {
    contents: `
      import { Easel, SIZE } from './easel.ts';
      import { find } from '../../src/world/shelf.ts';
      import { PIECES } from '../../../world/src/pieces/index.ts';
      const all = find(PIECES, '');
      const [one, sheet] = [document.createElement('canvas'), document.createElement('canvas')];
      sheet.width = SIZE * ${ACROSS};
      sheet.height = SIZE * Math.ceil(all.length / ${ACROSS});
      const pen = sheet.getContext('2d');
      const easel = new Easel(one);
      window.next = (i) => {
        if (i >= all.length) return null;
        easel.draw(all[i]);
        pen.drawImage(one, (i % ${ACROSS}) * SIZE, Math.floor(i / ${ACROSS}) * SIZE);
        return all[i].id;
      };
      window.done = () => ({ pieces: all.map((p) => p.id), picture: sheet.toDataURL('image/webp', 0.9) });`,
    resolveDir: here,
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  target: 'es2022',
  write: false,
  logLevel: 'error',
  tsconfigRaw: { compilerOptions: { strict: true } },
  plugins: [{ name: 'kit', setup: (b) => b.onResolve({ filter: /^three(\/|$)/ }, ({ path: at, kind, pluginData }) => (pluginData === 'kit' ? undefined : b.resolve(at, { resolveDir: world, kind, pluginData: 'kit' }))) }],
});
const server = createServer((req, res) =>
  req.url === '/main.js' ? res.writeHead(200, { 'content-type': 'text/javascript' }).end(outputFiles[0].contents) : res.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><link rel="icon" href="data:,"><script type="module" src="main.js"></script>'),
);
await new Promise((up) => server.listen(Number(process.env.PORT ?? 0), '127.0.0.1', up));
const chrome = await openChrome();
try {
  const page = await chrome.page({ width: 400, height: 300, scale: 1, touch: false });
  await page.go(`http://127.0.0.1:${server.address().port}/`);
  while (!(await page.run(() => typeof window.done === 'function'))) await new Promise((r) => setTimeout(r, 100));
  for (let i = 0; ; i++) if (!(await page.run((n) => window.next(n), i))) break;
  const { pieces, picture } = await page.run(() => window.done());
  if (page.errors.length) throw new Error(page.errors.join('\n'));
  const bytes = Buffer.from(picture.split(',')[1], 'base64');
  writeFileSync(path.join(here, 'pieces.webp'), bytes);
  writeFileSync(path.join(here, 'pieces.json'), `${JSON.stringify({ across: ACROSS, pieces })}\n`);
  console.log(`${pieces.length} pieces, ${(bytes.length / 1024).toFixed(0)} KB`);
} finally {
  await chrome.close();
  server.close();
}
