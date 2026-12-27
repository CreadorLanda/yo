/** How many bytes a text is once it is sent. The server counts those, and not letters. */
export function bytesOf(words: string): number {
  let n = 0;
  for (let i = 0; i < words.length; i++) {
    const c = words.charCodeAt(i);
    if (c < 0x80) n += 1;
    else if (c < 0x800) n += 2;
    // Two halves of one letter, four bytes together.
    else if (c >= 0xd800 && c < 0xe000) n += 2;
    else n += 3;
  }
  return n;
}
