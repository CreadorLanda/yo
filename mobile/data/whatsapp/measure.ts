import { sniffImage } from '@/data/sticker-intake';

/**
 * How big a picture is and how long a recording lasts, read from the file, so
 * that a bubble has its shape before anything is downloaded.
 */
export function measure(bytes: Uint8Array, mime: string): { w?: number; h?: number; ms?: number } {
  if (mime.startsWith('image/')) {
    const info = sniffImage(bytes);
    return info ? { w: info.width, h: info.height } : {};
  }
  if (mime === 'audio/ogg') {
    const ms = oggMs(bytes);
    return ms ? { ms } : {};
  }
  return {};
}

/** WhatsApp's voice notes are Opus in Ogg: the last page says where it ends, at 48 kHz. */
function oggMs(b: Uint8Array): number | null {
  for (let i = b.length - 14; i >= 0; i--) {
    if (b[i] !== 0x4f || b[i + 1] !== 0x67 || b[i + 2] !== 0x67 || b[i + 3] !== 0x53) continue;
    const u32 = (at: number) => (b[at] | (b[at + 1] << 8) | (b[at + 2] << 16) | (b[at + 3] << 24)) >>> 0;
    const samples = u32(i + 6) + u32(i + 10) * 2 ** 32;
    const ms = Math.round(samples / 48);
    // A page may carry no end ("-1"), and no voice note lasts a day.
    return ms > 0 && ms < 86_400_000 ? ms : null;
  }
  return null;
}
