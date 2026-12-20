import type { Story } from '@/data/mock';

/**
 * Put each collaborative story's parts together, oldest first.
 *
 * The feed arrives newest first, one story at a time, so the parts of a
 * collaborative story are scattered among everyone else's. Watching it means
 * playing them as one, in the order they were added: the group takes the
 * place of its newest part, and its parts follow one another from the oldest.
 * Everything else keeps its order.
 */
export function groupCollabs<T extends Pick<Story, 'id' | 'collabId' | 'createdAt'>>(feed: T[]): T[] {
  const parts = new Map<string, T[]>();
  for (const s of feed) {
    if (!s.collabId) continue;
    const list = parts.get(s.collabId) ?? [];
    list.push(s);
    parts.set(s.collabId, list);
  }
  if (parts.size === 0) return feed;

  const at = (s: T) => (s.createdAt ? Date.parse(s.createdAt) : Number.POSITIVE_INFINITY);
  for (const list of parts.values()) {
    // Equal times keep the order they came in, so the result is stable.
    list.sort((a, b) => at(a) - at(b));
  }
  const placed = new Set<string>();
  const out: T[] = [];
  for (const s of feed) {
    if (!s.collabId) {
      out.push(s);
    } else if (!placed.has(s.collabId)) {
      placed.add(s.collabId);
      out.push(...(parts.get(s.collabId) ?? []));
    }
  }
  return out;
}

/**
 * Who is in a collaborative story: everyone who accepted, the owner first.
 * Someone still deciding on an invite is not shown as making it.
 */
export function collabMembers<T extends { pending?: boolean }>(contributors: T[] | undefined): T[] {
  return (contributors ?? []).filter((c) => !c.pending);
}

/** The people to show on a collaborative story: the owner first, then the rest. */
export function collabNames(story: Pick<Story, 'collab'>, max = 3): { shown: string[]; more: number } {
  const all = collabMembers(story.collab?.contributors).map((c) => c.display_name || c.username);
  return { shown: all.slice(0, max), more: Math.max(0, all.length - max) };
}

type CollabPerson = { display_name?: string; username: string; is_owner: boolean; pending?: boolean };

/**
 * What a collaborative story's card is called. A story without a name used to
 * fall back to "Collaborative stories", the page's own title (#653): name it
 * after its owner instead.
 */
export function collabCardTitle(collab: {
  title: string;
  is_owner: boolean;
  contributors: CollabPerson[];
}): { kind: 'named'; title: string } | { kind: 'mine' } | { kind: 'owner'; name: string } {
  const title = collab.title.trim();
  if (title) return { kind: 'named', title };
  if (collab.is_owner) return { kind: 'mine' };
  const owner = collab.contributors.find((c) => c.is_owner);
  return owner ? { kind: 'owner', name: owner.display_name || owner.username } : { kind: 'mine' };
}

/**
 * The line under a collaborative story's name. While nobody but the owner has
 * accepted, "With <owner>" says nothing useful to the owner, who sees the
 * invite pending just below: say who it is waiting for instead (#653).
 */
export function collabMemberLine(
  contributors: CollabPerson[],
  max = 3,
): { kind: 'with' | 'waiting'; names: string[]; more: number } {
  const name = (c: CollabPerson) => c.display_name || c.username;
  const accepted = collabMembers(contributors);
  const pending = contributors.filter((c) => c.pending);
  const people = accepted.length <= 1 && pending.length > 0 ? pending : accepted;
  const kind = people === pending ? 'waiting' : 'with';
  const all = people.map(name);
  return { kind, names: all.slice(0, max), more: Math.max(0, all.length - max) };
}
