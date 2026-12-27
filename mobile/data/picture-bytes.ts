/** What a picture is by its first bytes, whatever it is called or said to be. Pure. */
export function pictureKind(b: Uint8Array): 'image/png' | 'image/jpeg' | 'image/webp' | null {
  const is = (at: number, ...these: number[]) => these.every((v, i) => b[at + i] === v);
  if (is(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'image/png';
  if (is(0, 0xff, 0xd8, 0xff)) return 'image/jpeg';
  if (is(0, 0x52, 0x49, 0x46, 0x46) && is(8, 0x57, 0x45, 0x42, 0x50)) return 'image/webp';
  return null;
}

/** As an address that a picture can be drawn from, with nothing written anywhere. */
export function dataAddress(bytes: Uint8Array, kind: string): string {
  let text = '';
  // Not all at once: a call takes only so many arguments.
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return `data:${kind};base64,${btoa(text)}`;
}
