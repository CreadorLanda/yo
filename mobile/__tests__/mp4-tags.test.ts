import { describe, expect, test } from 'bun:test';

import { blankMp4Tags, type OpenFile } from '@/data/mp4-tags';

const text = (s: string) => new TextEncoder().encode(s);
function box(kind: string, ...parts: Uint8Array[]): Uint8Array {
  const size = 8 + parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(size);
  new DataView(out.buffer).setUint32(0, size);
  out.set(text(kind), 4);
  let at = 8;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
const join = (...parts: Uint8Array[]) => box('xxxx', ...parts).slice(8);
const has = (bytes: Uint8Array, s: string) => Buffer.from(bytes).includes(s);

function open(bytes: Uint8Array): OpenFile {
  return {
    size: bytes.length,
    read: (at, n) => bytes.slice(at, at + n),
    write: (at, b) => {
      if (at + b.length > bytes.length) throw new Error('past the end');
      bytes.set(b, at);
    },
  };
}

describe('mp4 tags', () => {
  test('the place and the buyer go, the sound and every address stay', () => {
    const file = join(
      box('ftyp', text('M4A ')),
      box('mdat', text('sound udta sound')),
      box(
        'moov',
        box('mvhd', text('times')),
        box('trak', box('tkhd', text('track')), box('udta', text('name of the track'))),
        box('udta', text('+38.7223-009.1393/')),
        box('meta', text('someone@example.com')),
      ),
      box('uuid', text('more tags')),
    );
    const before = file.slice();
    expect(blankMp4Tags(open(file))).toBe(4);
    expect(file.length).toBe(before.length);
    for (const gone of ['+38.7223', 'someone@', 'name of the track', 'more tags']) expect(has(file, gone)).toBe(false);
    for (const kept of ['sound udta sound', 'times', 'track', 'M4A ']) expect(has(file, kept)).toBe(true);
    // Nothing is left to do the second time.
    expect(blankMp4Tags(open(file))).toBe(0);
  });

  test('a box with a long size, and one that goes to the end', () => {
    const long = new Uint8Array(16 + 5);
    const v = new DataView(long.buffer);
    v.setUint32(0, 1);
    long.set(text('mdat'), 4);
    v.setUint32(12, long.length);
    const last = box('udta', text('secret'));
    new DataView(last.buffer).setUint32(0, 0);
    const file = join(box('ftyp', text('isom')), long, last);
    expect(blankMp4Tags(open(file))).toBe(1);
    expect(has(file, 'secret')).toBe(false);
  });

  test('other files are not touched', () => {
    for (const other of [text('ID3 a song with udta inside'), new Uint8Array(3), join(box('RIFF', text('udta')))]) {
      const copy = other.slice();
      expect(blankMp4Tags(open(other))).toBe(0);
      expect(other).toEqual(copy);
    }
  });

  test('a broken size stops it before it writes', () => {
    const file = join(box('ftyp', text('isom')), box('moov', box('udta', text('x'))));
    new DataView(file.buffer).setUint32(12, 9_999_999);
    const copy = file.slice();
    expect(blankMp4Tags(open(file))).toBe(0);
    expect(file).toEqual(copy);
  });
});
