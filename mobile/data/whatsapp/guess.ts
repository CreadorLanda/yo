/** What can be told from an export before asking the person (#771). */

const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u200e\u200f\u202a-\u202e~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

export const sameName = (a: string, b: string) => plain(a) !== '' && plain(a) === plain(b);

export function guessKind(people: string[], title: string | null): 'direct' | 'group' {
  if (people.length > 2) return 'group';
  // Two who talked in a group: the file has the group's name, not theirs.
  if (people.length === 2 && title && !people.some((p) => sameName(p, title))) return 'group';
  return 'direct';
}

/** Which of them imported it: the place in the list, or null when nothing says. */
export function guessMe(people: string[], title: string | null, kind: 'direct' | 'group', myName: string): number | null {
  if (kind === 'direct' && title) {
    // The file is named after the other person.
    const other = people.findIndex((p) => sameName(p, title));
    if (other >= 0 && people.length === 2) return 1 - other;
    if (other < 0 && people.length === 1) return 0;
  }
  const i = people.findIndex((p) => sameName(p, myName));
  return i >= 0 ? i : null;
}

/**
 * Members of the group with the same name as somebody in the export. A name two
 * of them have points at nobody: a wrong match puts words in someone's mouth.
 */
export function matchMembers(people: string[], members: { id: string; name: string }[], me: number | null): Record<number, string> {
  const out: Record<number, string> = {};
  people.forEach((name, i) => {
    if (i === me) return;
    const found = members.filter((m) => sameName(m.name, name));
    if (found.length === 1) out[i] = found[0].id;
  });
  return out;
}
