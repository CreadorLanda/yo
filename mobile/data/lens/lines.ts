/**
 * The line of a place in a JSON text, which is all that somebody who wrote it by
 * hand wants to know. `at`: by keys and by places in lists. What is not there has
 * the line of whatever should have had it. 1 when the text is not JSON at all.
 * Pure.
 */
export function lineOf(text: string, at: readonly (string | number)[]): number {
  let i = 0;
  const lineAt = (to: number) => {
    let line = 1;
    for (let k = 0; k < to && k < text.length; k++) if (text[k] === '\n') line++;
    return line;
  };
  const space = () => {
    while (/\s/.test(text[i] ?? '')) i++;
  };
  const words = (): string => {
    const from = i++;
    while (i < text.length && text[i] !== '"') i += text[i] === '\\' ? 2 : 1;
    i++;
    try {
      return JSON.parse(text.slice(from, i)) as string;
    } catch {
      return '';
    }
  };
  /** Goes over what is at `i`. The place it found, or null when it went past. */
  const go = (left: readonly (string | number)[]): number | null => {
    space();
    const from = i;
    const open = text[i];
    if (!left.length) return from;
    if (open !== '{' && open !== '[') {
      if (open === '"') words();
      else while (i < text.length && !/[,\]}\s]/.test(text[i])) i++;
      return null;
    }
    i++;
    for (let n = 0; i < text.length; n++) {
      space();
      if (text[i] === '}' || text[i] === ']') break;
      const start = i;
      let key: string | number = n;
      if (open === '{') {
        if (text[i] !== '"') return null;
        key = words();
        space();
        i++;
      }
      // A key is where the eye goes, and not to what comes after it.
      if (key === left[0]) return left.length === 1 ? start : (go(left.slice(1)) ?? start);
      go([NOWHERE]);
      space();
      if (text[i] === ',') i++;
    }
    i++;
    return null;
  };
  const found = go(at);
  if (found !== null) return lineAt(found);
  return at.length ? lineOf(text, at.slice(0, -1)) : 1;
}

/** Of nothing that a file may have: it makes `go` pass over all of it. */
const NOWHERE = '\u0000';
