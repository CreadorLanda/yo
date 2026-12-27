/**
 * Small models to try `world.model` with, made here and not kept: a block of 1 × 2 × 1 with a picture on it, that turns when it
 * has an animation, and with `small` packed by meshopt as gltfpack does it.
 */
import { MeshoptEncoder } from 'meshoptimizer';
import { deflateSync, crc32 } from 'node:zlib';

const TAU = Math.PI * 2;

/** A picture of 8 × 8, half of one colour and half of another. */
export function png([a, b] = [[230, 70, 60], [250, 200, 60]]) {
  const rows = Buffer.concat(Array.from({ length: 8 }, () => Buffer.from([0, ...Array.from({ length: 8 }, (_, x) => (x < 4 ? a : b)).flat()])));
  const chunk = (name, data) => {
    const body = Buffer.concat([Buffer.from(name), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(8, 0);
  head.writeUInt32BE(8, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}

/** @param {{ plays?: string, small?: boolean }} [how] */
export async function glb({ plays, small = false } = {}) {
  await MeshoptEncoder.ready;
  const [at, up, uv, index] = [[], [], [], []];
  for (const axis of [0, 1, 2])
    for (const side of [-1, 1]) {
      const n = at.length / 3;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const p = [0, 0, 0];
        p[axis] = side;
        p[(axis + 1) % 3] = u * side;
        p[(axis + 2) % 3] = v;
        at.push(p[0] * 0.5, p[1], p[2] * 0.5);
        up.push(...[0, 0, 0].map((_, i) => (i === axis ? side : 0)));
        uv.push(u / 2 + 0.5, v / 2 + 0.5);
      }
      index.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
  const bins = [];
  const views = [];
  let long = 0;
  const put = (bytes) => {
    const b = Buffer.from(bytes.buffer ? bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) : bytes);
    const from = long;
    const pad = Buffer.alloc((4 - (b.length % 4)) % 4);
    bins.push(b, pad);
    long += b.length + pad.length;
    return { byteOffset: from, byteLength: b.length };
  };
  const spare = { byteLength: 0 };
  const view = (array, count, stride, mode) => {
    if (!small || !mode) return views.push({ buffer: 0, ...put(array) }) - 1;
    const packed = mode === 'TRIANGLES' ? MeshoptEncoder.encodeIndexBuffer(new Uint8Array(array.buffer), count, stride) : MeshoptEncoder.encodeVertexBuffer(new Uint8Array(array.buffer), count, stride);
    spare.byteLength += count * stride;
    return views.push({ buffer: 1, byteOffset: spare.byteLength - count * stride, byteLength: count * stride, ...(mode === 'ATTRIBUTES' ? { byteStride: stride } : {}), extensions: { EXT_meshopt_compression: { buffer: 0, ...put(packed), byteStride: stride, count, mode } } }) - 1;
  };
  const many = at.length / 3;
  const accessors = [
    { bufferView: view(new Float32Array(at), many, 12, 'ATTRIBUTES'), componentType: 5126, count: many, type: 'VEC3', min: [-0.5, -1, -0.5], max: [0.5, 1, 0.5] },
    { bufferView: view(new Float32Array(up), many, 12, 'ATTRIBUTES'), componentType: 5126, count: many, type: 'VEC3' },
    { bufferView: view(new Float32Array(uv), many, 8, 'ATTRIBUTES'), componentType: 5126, count: many, type: 'VEC2' },
    { bufferView: view(new Uint32Array(index), index.length, 4, 'TRIANGLES'), componentType: 5125, count: index.length, type: 'SCALAR' },
  ];
  const picture = views.push({ buffer: 0, ...put(png()) }) - 1;
  let animations;
  if (plays) {
    const times = [0, 0.5, 1, 1.5, 2];
    accessors.push({ bufferView: view(new Float32Array(times), 5, 4), componentType: 5126, count: 5, type: 'SCALAR', min: [0], max: [2] });
    accessors.push({ bufferView: view(new Float32Array(times.flatMap((t) => [0, Math.sin((t / 2) * TAU * 0.5), 0, Math.cos((t / 2) * TAU * 0.5)])), 5, 16), componentType: 5126, count: 5, type: 'VEC4' });
    animations = [{ name: plays, samplers: [{ input: 4, output: 5 }], channels: [{ sampler: 0, target: { node: 0, path: 'rotation' } }] }];
  }
  const packs = small ? { extensionsUsed: ['EXT_meshopt_compression'], extensionsRequired: ['EXT_meshopt_compression'] } : {};
  const json = {
    asset: { version: '2.0' },
    ...packs,
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, translation: [3, 5, -2] }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.8 } }],
    textures: [{ source: 0, sampler: 0 }],
    samplers: [{ magFilter: 9728, minFilter: 9728 }],
    images: [{ bufferView: picture, mimeType: 'image/png' }],
    animations,
    accessors,
    bufferViews: views,
    buffers: [{ byteLength: long }, ...(small ? [{ byteLength: spare.byteLength, extensions: { EXT_meshopt_compression: { fallback: true } } }] : [])],
  };
  let text = Buffer.from(JSON.stringify(json));
  text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 32)]);
  const bin = Buffer.concat(bins);
  const head = Buffer.alloc(20);
  [0x46546c67, 2, 28 + text.length + bin.length, text.length, 0x4e4f534a].forEach((n, i) => head.writeUInt32LE(n, i * 4));
  const mid = Buffer.alloc(8);
  mid.writeUInt32LE(bin.length, 0);
  mid.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, text, mid, bin]);
}

/** A sound of so many seconds: one note, that goes away. */
export function wav(seconds = 0.4, hz = 440, rate = 8000) {
  const many = Math.round(seconds * rate);
  const out = Buffer.alloc(44 + many * 2);
  out.write('RIFF', 0);
  out.writeUInt32LE(36 + many * 2, 4);
  out.write('WAVEfmt ', 8);
  out.writeUInt32LE(16, 16);
  [1, 1].forEach((n, i) => out.writeUInt16LE(n, 20 + i * 2));
  out.writeUInt32LE(rate, 24);
  out.writeUInt32LE(rate * 2, 28);
  [2, 16].forEach((n, i) => out.writeUInt16LE(n, 32 + i * 2));
  out.write('data', 36);
  out.writeUInt32LE(many * 2, 40);
  for (let i = 0; i < many; i++) out.writeInt16LE(Math.round(Math.sin((i / rate) * hz * TAU) * 12000 * (1 - i / many)), 44 + i * 2);
  return out;
}
