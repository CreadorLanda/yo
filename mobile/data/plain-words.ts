/**
 * Words that somebody else wrote and the app is going to show as its own: the
 * name of a creation, what a creator says of it. Pure.
 */

/** What cannot be seen, breaks a line, or turns around what comes after it. */
const HIDDEN = /[\p{Cc}\p{Cf}\u2028\u2029]+/gu;

const cut = (text: string, most: number): string => {
  // By letters and not by units, or an emoji on the edge would be left in half.
  const letters = [...text];
  return letters.length > most ? letters.slice(0, most).join('').trimEnd() : text;
};

/** One line, up to `most` letters. Undefined when there is nothing to read in it. */
export function oneLine(v: unknown, most: number): string | undefined {
  if (typeof v !== 'string') return undefined;
  return cut(v.slice(0, most * 8).replace(HIDDEN, ' ').replace(/\s+/g, ' ').trim(), most) || undefined;
}

/** The same with its paragraphs: never more than one empty line between two. */
export function paragraphs(v: unknown, most: number): string | undefined {
  if (typeof v !== 'string') return undefined;
  const lines = v.slice(0, most * 8).replace(/\r\n?/g, '\n').split('\n').map((l) => l.replace(HIDDEN, ' ').replace(/[^\S\n]+/g, ' ').trim());
  return cut(lines.join('\n').replace(/\n{3,}/g, '\n\n').trim(), most) || undefined;
}
