/**
 * Makes light for a phone's data what the scripts beside this one wrote, and puts it into assets/:
 *
 *   node pack.mjs FOLDER
 *
 * Needs `convert` (ImageMagick) and `gltfpack` on the path, or in GLTFPACK.
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { MeshoptEncoder } from 'meshoptimizer';

const from = process.argv[2],
  to = path.join(import.meta.dirname, '../assets');
await MeshoptEncoder.ready;

// The land: points, triangles and where everything stands. files.ts opens it again.
const way = JSON.parse(readFileSync(`${from}/way.json`, 'utf8')),
  land = readFileSync(`${from}/land.bin`),
  n = way.points,
  corners = way.triangles * 3,
  at = n * 19 + (-(n * 19) & 3);
const raw = new Uint32Array(land.buffer.slice(land.byteOffset + at, land.byteOffset + at + corners * 4));
// Points in the order in which they are used stand close to the ones they look like.
const place = new Uint32Array(n).fill(0xffffffff),
  index = new Uint32Array(corners);
let next = 0;
raw.forEach((p, i) => (index[i] = place[p] === 0xffffffff ? (place[p] = next++) : place[p]));
const point = new Uint8Array(next * 16);
for (let p = 0; p < n; p++) {
  if (place[p] === 0xffffffff) continue;
  const o = place[p] * 16;
  // Where it is: sixteen bits for each way and then the five smallest of each together.
  const [x, y, z] = [0, 4, 8].map((k) => land.readUInt32LE(p * 12 + k));
  new Uint16Array(point.buffer, o, 4).set([x >> 5, y >> 5, z >> 5, (x & 31) | ((y & 31) << 5) | ((z & 31) << 10)]);
  point.set(land.subarray(n * 12 + p * 3, n * 12 + p * 3 + 3), o + 8);
  point.set(land.subarray(n * 15 + p * 4, n * 15 + p * 4 + 4), o + 12);
}
// Two millimetres are enough for where a stone stands.
const things = new Float32Array(land.buffer.slice(land.byteOffset + at + corners * 4)).map((v) => Math.round(v * 512) / 512);
const parts = [
  MeshoptEncoder.encodeVertexBuffer(point, next, 16),
  MeshoptEncoder.encodeIndexBuffer(new Uint8Array(index.buffer), corners, 4),
  MeshoptEncoder.encodeVertexBuffer(new Uint8Array(things.buffer), things.length / 8, 32),
];
writeFileSync(`${to}/land.bin`, Buffer.concat([Buffer.from(new Uint32Array([next, corners, things.length / 8, ...parts.map((p) => p.length)]).buffer), ...parts]));
writeFileSync(`${to}/way.json`, JSON.stringify({ ...way, points: next }));

for (const name of ['car', 'kupapata', 'coupe', 'sedan', 'hatch', 'trail', 'van', 'jeep', 'lux', 'suv', 'grow'])
  execFileSync(process.env.GLTFPACK ?? 'gltfpack', ['-i', `${from}/${name}.glb`, '-o', `${to}/${name}.glb`, '-cc', '-kn', '-km', '-kv', '-vpf', '-vtf', '-vnf', '-vp', name === 'grow' ? '14' : '15', '-vt', '14', '-vn', '10']);

const wanted = new Set(readdirSync(to));
for (const f of readdirSync(from)) {
  if (!f.endsWith('.webp') || !wanted.has(f)) continue;
  const quality = /-n\.webp$/.test(f) ? 62 : /^(plants|car-|sky|marks)/.test(f) ? 74 : /-c\.webp$/.test(f) ? 66 : 0;
  if (quality) execFileSync('convert', [`${from}/${f}`, '-define', 'webp:method=6', '-define', 'webp:exact=true', '-quality', String(quality), `${to}/${f}`]);
  else copyFileSync(`${from}/${f}`, `${to}/${f}`);
}
let all = 0;
for (const f of readdirSync(to)) all += statSync(path.join(to, f)).size;
console.log(`assets: ${(all / 1024).toFixed(0)} KB`);
