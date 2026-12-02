/**
 * Mentions (#374): finding the `@query` being typed, the people who match it,
 * putting `@username` in the draft, and splitting a message into the parts
 * that mention someone. Pure, so it is tested on its own and shared by
 * chats, groups and channels.
 */

export type Mentionable = {
  id: string;
  name: string;
  /** Without the leading @. */
  username: string;
  avatarUri?: string;
  role?: string;
  isBot?: boolean;
};

const fold = (s: string) =>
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
 * Whether `text` mentions this username (#385). Same rules as the highlight,
 * so a notification never says "mentioned you" for something the bubble
 * would not draw as a mention — an email address, say.
 */
export function mentionsMe(text: string, username: string | null | undefined): boolean {
  const me = username?.replace(/^@/, '');
  if (!me || !text) return false;
  return splitMentions(text, [me]).some((part) => part.username);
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
  const mentioned = mentionsMe(input.text, input.username);
  if (!mentioned) return input.muted ? 'hide' : 'plain';
  return input.groupTitle ? 'mention_in_group' : 'mention';
}
