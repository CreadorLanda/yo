/**
 * Which extension a file gets on the phone.
 *
 * An iPhone's player goes by the name of a local file: a song kept as `.bin`
 * does not play there, while Android reads the content and never notices. So
 * the name comes from the first bytes, then from the type somebody said it was.
 */

/** Reads `length` bytes from `at`. Fewer come back at the end of the file. */
export type ByteReader = (at: number, length: number) => Uint8Array;

/** What the name can end in, for finding a copy saved on an earlier run. */
export const MEDIA_EXTS = [
  '.jpg', '.png', '.webp', '.gif', '.heic', '.avif',
  '.mp4', '.mov', '.webm',
  '.mp3', '.aac', '.m4a', '.wav', '.flac', '.ogg', '.aif', '.caf', '.amr',
  '.pdf',
] as const;

const MP4_BRANDS: Record<string, string> = {
  'qt  ': '.mov',
  'M4A ': '.m4a',
  'M4B ': '.m4a',
  heic: '.heic',
  heix: '.heic',
  hevc: '.heic',
  mif1: '.heic',
  msf1: '.heic',
  avif: '.avif',
};

export function extFromBytes(read: ByteReader): string | null {
  const head = read(0, 16);
  const text = (from: number, to: number) => String.fromCharCode(...head.subarray(from, to));
  if (head.length < 4) return null;
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return '.jpg';
  if (text(0, 4) === '\x89PNG') return '.png';
  if (text(0, 4) === 'GIF8') return '.gif';
  if (text(0, 4) === '%PDF') return '.pdf';
  if (text(0, 4) === 'fLaC') return '.flac';
  if (text(0, 4) === 'OggS') return '.ogg';
  if (text(0, 4) === 'caff') return '.caf';
  if (text(0, 5) === '#!AMR') return '.amr';
  if (head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) return '.webm';
  if (text(0, 4) === 'RIFF') {
    if (text(8, 12) === 'WEBP') return '.webp';
    if (text(8, 12) === 'WAVE') return '.wav';
    return null;
  }
  if (text(0, 4) === 'FORM' && text(8, 11) === 'AIF') return '.aif';
  if (text(4, 8) === 'ftyp') return MP4_BRANDS[text(8, 12)] ?? '.mp4';
  if (text(0, 3) === 'ID3' && head.length >= 10) {
    // The tag (title, cover) comes first; what kind of sound it is comes after.
    const size = (head[6] << 21) | (head[7] << 14) | (head[8] << 7) | head[9];
    return frameExt(read(10 + size, 2)) ?? '.mp3';
  }
  return frameExt(head);
}

/** MP3 and AAC both start each frame with eleven set bits; the layer tells them apart. */
function frameExt(b: Uint8Array): string | null {
  if (b.length < 2 || b[0] !== 0xff || (b[1] & 0xe0) !== 0xe0) return null;
  if ((b[1] & 0xf6) === 0xf0) return '.aac';
  return (b[1] & 0x06) !== 0 ? '.mp3' : null;
}

export function extFromMime(mime: string): string {
  const m = mime.toLowerCase();
  if (m.includes('webp')) return '.webp';
  if (m.includes('png')) return '.png';
  if (m.includes('jpeg') || m.includes('jpg')) return '.jpg';
  if (m.includes('gif')) return '.gif';
  if (m.includes('heic') || m.includes('heif')) return '.heic';
  if (m.includes('mp4')) return '.mp4';
  if (m.includes('quicktime')) return '.mov';
  if (m.includes('m4a')) return '.m4a';
  if (m.includes('aac')) return '.aac';
  if (m.includes('mpeg') || m.includes('mp3')) return '.mp3';
  if (m.includes('wav')) return '.wav';
  if (m.includes('flac')) return '.flac';
  if (m.includes('ogg') || m.includes('opus')) return '.ogg';
  if (m.includes('webm')) return '.webm';
  if (m.includes('pdf')) return '.pdf';
  return '.bin';
}

/** The extension for bytes in hand. */
export function mediaExt(bytes: Uint8Array, mime: string): string {
  return extFromBytes((at, n) => bytes.subarray(at, at + n)) ?? extFromMime(mime);
}
