/** How big a picture is, from its first bytes: a mod knows it before it draws. Pure. */
export function pictureSize(b: Uint8Array): [width: number, height: number] | null {
  const at = (i: number, n: number, big = true) => {
    let v = 0;
    for (let k = 0; k < n; k++) v = big ? v * 256 + (b[i + k] ?? 0) : v + (b[i + k] ?? 0) * 256 ** k;
    return v;
  };
  const says = (i: number, word: string) => [...word].every((c, k) => b[i + k] === c.charCodeAt(0));
  if (b.length < 30) return null;
  if (at(0, 4) === 0x89504e47 && says(12, 'IHDR')) return [at(16, 4), at(20, 4)];
  if (says(0, 'RIFF') && says(8, 'WEBP')) {
    if (says(12, 'VP8X')) return [1 + at(24, 3, false), 1 + at(27, 3, false)];
    if (says(12, 'VP8L')) {
      const v = at(21, 4, false);
      return [1 + (v & 0x3fff), 1 + (Math.floor(v / 0x4000) & 0x3fff)];
    }
    if (says(12, 'VP8 ')) return [at(26, 2, false) & 0x3fff, at(28, 2, false) & 0x3fff];
    return null;
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    for (let i = 2; i + 9 < b.length; ) {
      if (b[i] !== 0xff) return null;
      const mark = b[i + 1];
      if (mark >= 0xc0 && mark <= 0xcf && mark !== 0xc4 && mark !== 0xc8 && mark !== 0xcc) return [at(i + 7, 2), at(i + 5, 2)];
      i += 2 + at(i + 2, 2);
    }
    return null;
  }
  if (says(0, 'GIF8')) return [at(6, 2, false), at(8, 2, false)];
  return null;
}
