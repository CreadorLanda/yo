/**
 * Mentions (#374): finding the `@query` being typed, the people who match it,
 * putting `@username` in the draft, and splitting a message into the parts
 * that mention someone. Pure, so it is tested on its own and shared by
 * chats, groups and channels.
 */

export type Mentionable = {
  /** A person's id, or [EVERYONE_ID] for the whole group. */
  id: string;
  name: string;
  /** Without the leading @. */
  username: string;
  avatarUri?: string;
  role?: string;
  isBot?: boolean;
};

/** Without accents or capitals, to compare what is typed with a name. */
export const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

/**
 * The mention being typed: an `@` at the start or after a space, followed by
 * username characters up to the cursor. Null when the cursor is elsewhere.
 */
export function activeMention(text: string, cursor: number = text.length): { start: number; query: string } | null {
  const before = text.slice(0, cursor);
  const m = /(^|\s)@([\p{L}\p{N}_.]{0,32})$/u.exec(before);
  if (!m) return null;
  return { start: before.length - m[2].length - 1, query: m[2] };
}

/** People whose username or name starts (or a word of it starts) with the query. */
export function matchMentionables(people: Mentionable[], query: string, limit = 8): Mentionable[] {
  const q = fold(query);
  const scored = people
    .filter((p) => p.username)
    .map((p) => {
      const u = fold(p.username);
      const n = fold(p.name);
      const score = !q ? 1 : u.startsWith(q) ? 3 : n.startsWith(q) ? 2 : n.split(/\s+/).some((w) => w.startsWith(q)) || u.includes(q) ? 1 : 0;
      return { p, score };
    })
    .filter((x) => x.score > 0);
  scored.sort((a, b) => b.score - a.score || (a.p.isBot ? 1 : 0) - (b.p.isBot ? 1 : 0) || a.p.name.localeCompare(b.p.name));
  return scored.slice(0, limit).map((x) => x.p);
}

/** The draft with the mention being typed replaced by `@username `. */
export function insertMention(text: string, at: { start: number; query: string }, username: string): string {
  const end = at.start + 1 + at.query.length;
  const rest = text.slice(end);
  return `${text.slice(0, at.start)}@${username}${rest.startsWith(' ') ? '' : ' '}${rest}`;
}

/** Where the cursor is after `insertMention`: past the space that comes with it. */
export function afterMention(at: { start: number }, username: string): number {
  return at.start + username.length + 2;
}

export type MentionPart = { text: string; username?: string };

/**
 * A message split into plain text and mentions of known usernames — only
 * known ones, so an email address or a stray @ is left alone.
 */
export function splitMentions(text: string, usernames: string[]): MentionPart[] {
  const known = new Map(usernames.filter(Boolean).map((u) => [u.toLowerCase(), u]));
  if (!known.size || !text.includes('@')) return [{ text }];
  const parts: MentionPart[] = [];
  const re = /(^|[^\p{L}\p{N}_.@])@([\p{L}\p{N}_.]{1,32})/gu;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    // A username may end with a dot of punctuation: "@ana." mentions ana.
    let name = m[2];
    while (name.endsWith('.')) name = name.slice(0, -1);
    const hit = known.get(name.toLowerCase());
    if (!hit) continue;
    const at = m.index + m[1].length;
    if (at > last) parts.push({ text: text.slice(last, at) });
    parts.push({ text: `@${name}`, username: hit });
    last = at + 1 + name.length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts.length ? parts : [{ text }];
}

/**
 * The handles that address a whole group (#549). `todos` is what the
 * suggestion inserts in Portuguese, `everyone` in English; `all` is what
 * people type out of habit. A group member called one of these would be
 * mentioned by it too, which is also what that person would expect.
 */
export const EVERYONE_HANDLES = ['todos', 'everyone', 'all'] as const;

/** The suggestion row's id; never a real person's. */
export const EVERYONE_ID = '__everyone';

/** Whether `text` addresses every member, by the same rules as the highlight. */
export function mentionsEveryone(text: string): boolean {
  if (!text || !text.includes('@')) return false;
  return splitMentions(text, [...EVERYONE_HANDLES]).some((part) => part.username);
}

/**
 * Whether `text` mentions this username (#385). Same rules as the highlight,
 * so a notification never says "mentioned you" for something the bubble
 * would not draw as a mention — an email address, say.
 *
 * In a group, `@todos` mentions every member as well (#549). Bots are not
 * part of that: a bot is reached only by its own username (bot-routing), and
 * it never reads this.
 */
export function mentionsMe(
  text: string,
  username: string | null | undefined,
  opts: { group?: boolean } = {},
): boolean {
  if (!text) return false;
  if (opts.group && mentionsEveryone(text)) return true;
  const me = username?.replace(/^@/, '');
  if (!me) return false;
  return splitMentions(text, [me]).some((part) => part.username);
}

/**
 * The "everyone" row offered first in a group's suggestions, when what is
 * typed could be its start (#549). `handle` is the locale's word for it.
 */
export function everyoneSuggestion(query: string, handle: string, name: string): Mentionable | null {
  const q = fold(query);
  const hit = [handle, ...EVERYONE_HANDLES].some((h) => fold(h).startsWith(q)) || fold(name).startsWith(q);
  return hit ? { id: EVERYONE_ID, name, username: handle } : null;
}

export type MentionNotice = 'hide' | 'plain' | 'mention' | 'mention_in_group';

/**
 * How to announce a decrypted message push (#385). A muted chat stays quiet
 * unless the message mentions you; a mention gets its own title, naming the
 * group when there is one.
 */
export function mentionNotice(input: {
  text: string;
  username: string | null | undefined;
  muted: boolean;
  groupTitle?: string;
}): MentionNotice {
  // A group is what gives `@todos` its meaning (#549).
  const mentioned = mentionsMe(input.text, input.username, { group: !!input.groupTitle });
  if (!mentioned) return input.muted ? 'hide' : 'plain';
  return input.groupTitle ? 'mention_in_group' : 'mention';
}
