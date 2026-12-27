/**
 * One game on a page of its own, built again each time it is opened:
 *
 *   node dev.mjs trumuno 4100
 *
 * The address dresses it: ?theme=dark&color=FF7A59&top=44&bottom=20&lang=en
 */
import { createServer } from 'node:http';
import { pack } from './build.mjs';

const TYPES = { js: 'text/javascript', html: 'text/html; charset=utf-8', json: 'application/json', webp: 'image/webp' };

export const serve = (id, port = 0, entry) =>
  new Promise((up) => {
    let files = {};
    const server = createServer(async (req, res) => {
      const name = new URL(req.url, 'http://x').pathname.slice(1) || 'index.html';
      try {
        if (name === 'index.html') ({ files } = await pack(id, true, entry));
      } catch (e) {
        return res.writeHead(500, { 'content-type': 'text/plain' }).end(String(e));
      }
      if (!files[name]) return res.writeHead(404).end();
      res
        .writeHead(200, { 'content-type': TYPES[name.split('.').pop()] ?? 'application/octet-stream', 'cache-control': 'no-store' })
        .end(files[name]);
    });
    server.listen(port, '127.0.0.1', () => up({ url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() }));
  });

if (process.argv[1] === import.meta.filename) {
  const [id = 'trumuno', port = '4100'] = process.argv.slice(2);
  console.log(`${id}: ${(await serve(id, Number(port))).url}`);
}
