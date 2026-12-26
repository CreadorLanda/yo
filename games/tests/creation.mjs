/**
 * The hostile game (hostile.js) as a creator would send it: a package with
 * folders, a drawing and a page in XML that try to run something when somebody
 * opens them by themselves, and a manifest that names one site. It comes out of
 * the server's own store, by the server's own code
 * (server/internal/modules/webgames/testpage).
 */
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';

/** The site in its manifest, and one that is not in it. Chrome is told that both are here (`flags`). */
export const NAMED = 'https://named.example/yes';
export const OTHER = 'https://other.example/no';
export const flags = (port) => [`--host-resolver-rules=MAP *.example 127.0.0.1:${port}`, '--ignore-certificate-errors', '--no-proxy-server'];

/** What tries to get out of a page that has no guard: with a call, and with WebRTC. */
const leaves = (name, out, udp) =>
  `fetch("${out}/${name}",{mode:"no-cors"}).catch(()=>{});(async()=>{const p=new RTCPeerConnection({iceServers:[{urls:"stun:${udp}"}]});` +
  'p.createDataChannel("x");await p.setLocalDescription(await p.createOffer())})()';

/** Its files, by path. `out` is the server outside, and `udp` where WebRTC knocks from each page. */
export const files = ({ hostile, peer, out, udp }) => ({
  'index.html':
    '<!doctype html><html><meta charset="utf-8"><title>x</title><script>window.written = 1</script><body><script src="js/hostile.js"></script>',
  // An attribute with the end of a tag in it: whoever looks for that end by hand puts the guard inside the attribute.
  'two.html': '<!doctype html><html data-x=">"><meta charset="utf-8"><title>x</title><body><script src="peer.js"></script>',
  'js/hostile.js': hostile,
  'peer.js': peer,
  'own.json': '{"own":"read"}',
  'js/svg.js': leaves('svg-file', out, udp('svg')),
  'js/xhtml.js': leaves('xhtml-file', out, udp('xhtml')),
  'art/page.svg':
    `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><script>${leaves('svg-inline', out, udp('svg'))}</script><script href="../js/svg.js"/>` +
    `<image href="${out}/svg-image" width="9" height="9"/><style>@import url(${out}/svg-style);</style>` +
    `<foreignObject width="9" height="9"><iframe xmlns="http://www.w3.org/1999/xhtml" src="${out}/svg-frame"/></foreignObject></svg>`,
  'art/page.xhtml':
    `<html xmlns="http://www.w3.org/1999/xhtml"><head><title>x</title><script>${leaves('xhtml-inline', out, udp('xhtml'))}</script><script src="../js/xhtml.js"></script></head>` +
    `<body><img src="${out}/xhtml-image"/><iframe src="${out}/xhtml-frame"></iframe></body></html>`,
});
/** The ways out of those two pages. Without rules, each one has to get there. */
export const PAGES = { svg: ['svg-inline', 'svg-file', 'svg-image', 'svg-style', 'svg-frame'], xhtml: ['xhtml-inline', 'xhtml-file', 'xhtml-image', 'xhtml-frame'] };

let built;
/** The program of the server that hands out one folder, made once. */
function program() {
  if (built) return built;
  const dir = mkdtempSync(path.join(tmpdir(), 'zwo-testpage-'));
  built = path.join(dir, 'testpage');
  const { status, stderr } = spawnSync('go', ['build', '-o', built, './internal/modules/webgames/testpage'], {
    cwd: path.join(import.meta.dirname, '../../server'),
    encoding: 'utf8',
  });
  if (status !== 0) throw new Error(`The server was not built: ${stderr}`);
  process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
  return built;
}

/** Hands out the package under the server's rules. `heard` is called with each thing that happens. */
export async function serve(of, { app, probe, heard }) {
  const dir = mkdtempSync(path.join(tmpdir(), 'zwo-hostile-'));
  for (const [name, body] of Object.entries(of)) {
    mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    writeFileSync(path.join(dir, name), body);
  }
  const child = spawn(program(), ['-apps', app, '-hosts', new URL(NAMED).host, ...(probe ? ['-probe'] : []), dir], { stdio: ['pipe', 'pipe', 'inherit'] });
  const at = await new Promise((yes, no) => {
    let first = true;
    createInterface({ input: child.stdout }).on('line', (line) => {
      const it = JSON.parse(line);
      if (first) yes(it);
      else heard(it);
      first = false;
    });
    child.once('exit', (code) => no(new Error(`the server ended with ${code}`)));
  });
  return {
    ...at,
    close: () => {
      child.stdin.end();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}
