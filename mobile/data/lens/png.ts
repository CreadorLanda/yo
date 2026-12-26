import { zlibSync } from 'fflate';

/**
 * A PNG written point by point, for a table of colours: none of its numbers may
 * be lost, and the same table has to give the same file on every machine. Pure.
 */

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function check(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = TABLE[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function part(name: string, body: Uint8Array): Uint8Array {
  const out = new Uint8Array(body.length + 12);
  const view = new DataView(out.buffer);
  view.setUint32(0, body.length);
  for (let i = 0; i < 4; i++) out[4 + i] = name.charCodeAt(i);
  out.set(body, 8);
  view.setUint32(8 + body.length, check(out.subarray(4, 8 + body.length)));
  return out;
}

/** What is left of a row when each point is guessed from the one before it, the one above, or both. */
function guessed(how: number, row: Uint8Array, above: Uint8Array | null, each: number, into: Uint8Array): number {
  let weight = 0;
  for (let i = 0; i < row.length; i++) {
    const a = i >= each ? row[i - each] : 0;
    const b = above ? above[i] : 0;
    const c = above && i >= each ? above[i - each] : 0;
    let guess = 0;
    if (how === 1) guess = a;
    else if (how === 2) guess = b;
    else if (how === 3) guess = (a + b) >> 1;
    else if (how === 4) {
      const [pa, pb, pc] = [Math.abs(b - c), Math.abs(a - c), Math.abs(a + b - 2 * c)];
      guess = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
    }
    const left = (row[i] - guess) & 255;
    into[i] = left;
    weight += left < 128 ? left : 256 - left;
  }
  return weight;
}

/** `points`: three bytes for each one, red first, or a single one of grey. */
export function writePng(points: Uint8Array, width: number, height: number): Uint8Array {
  const each = points.length === width * height ? 1 : 3;
  const wide = width * each;
  const body = new Uint8Array((wide + 1) * height);
  const tries = Array.from({ length: 5 }, () => new Uint8Array(wide));
  for (let y = 0; y < height; y++) {
    const row = points.subarray(y * wide, (y + 1) * wide);
    const above = y ? points.subarray((y - 1) * wide, y * wide) : null;
    let best = 0;
    let least = Infinity;
    for (let how = 0; how < 5; how++) {
      const weight = guessed(how, row, above, each, tries[how]);
      if (weight < least) [best, least] = [how, weight];
    }
    body[y * (wide + 1)] = best;
    body.set(tries[best], y * (wide + 1) + 1);
  }
  const head = new Uint8Array(13);
  const view = new DataView(head.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  head.set([8, each === 1 ? 0 : 2, 0, 0, 0], 8);
  const parts = [Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), part('IHDR', head), part('IDAT', zlibSync(body, { level: 9 })), part('IEND', new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
