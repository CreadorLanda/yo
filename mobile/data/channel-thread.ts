/**
 * A channel's posts in the form every message has, so the same bubbles draw
 * them. Pure, for tests.
 */
import type { Wear } from '@/data/lens/look';
import { cardOf } from '@/data/channel-card';
import { formatCount } from '@/data/format-count';
import { firstLink } from '@/data/link-preview';
import { formatMsgTime } from '@/data/message-map';
import type { ChannelPost, Message } from '@/data/mock';
import type { OnItsWay } from '@/data/open-outbox';

/** Written here and not in the channel yet. */
export type PostOnItsWay = OnItsWay & {
  text: string;
  type: 'text' | 'image' | 'video' | 'live' | 'voice';
  /** `wear`: the filter that it was chosen with, which is put on it before it goes. */
  file?: { uri: string; mime?: string; width?: number; height?: number; durationMs?: number; wear?: Wear };
  /** Where the server has the file, once it does. */
  media_url?: string;
  media_id?: string;
  /** The other apps it goes to as well (#337). */
  apps: string[];
};

/** Who writes in a channel, for whoever is on its team: anyone else only sees the channel. */
export type Team = ReadonlyMap<string, { name: string; avatar?: string }>;

const picture = (type?: ChannelPost['type']) => type === 'image' || type === 'video';

export function postBubbles(
  /** Oldest first. */
  posts: ChannelPost[],
  waiting: PostOnItsWay[],
  { me, channel, team, usernames, rows, files }: {
    me?: string;
    channel: string;
    team: Team;
    usernames: string[];
    /** The row a post had before it was there. */
    rows: ReadonlyMap<string, string>;
    /** The file on the phone of the ones that went from here: the server's copy would blink in its place. */
    files: ReadonlyMap<string, string>;
  },
): Message[] {
  const mentions = usernames.length > 0 ? { mentions: usernames } : {};
  const there = posts.map((p): Message => {
    const mine = !!me && p.authorId === me;
    const author = p.authorId ? team.get(p.authorId) : undefined;
    const kind = p.type ?? (p.mediaUri ? 'image' : 'text');
    const uri = files.get(p.id) ?? p.mediaUri;
    const card = cardOf(p);
    return {
      id: p.id,
      ...(rows.has(p.id) ? { rowId: rows.get(p.id) } : {}),
      text: p.text,
      fromMe: mine,
      timestamp: p.createdAt ? formatMsgTime(p.createdAt) : p.timestamp,
      ...(p.createdAt ? { sentAt: p.createdAt } : {}),
      views: formatCount(p.views),
      ...(mine ? {} : author ? { senderId: p.authorId, senderName: author.name, senderAvatarUri: author.avatar } : { senderId: channel }),
      ...(uri && picture(kind)
        ? { media: { type: kind === 'video' ? 'video' : 'image', uri, ...(p.media ?? {}) } }
        : {}),
      ...(card ? { linkPreview: card } : p.linkWait ? { linkWait: true } : {}),
      ...mentions,
    };
  });
  const here = waiting.map((w): Message => ({
    id: w.id,
    text: w.text,
    fromMe: true,
    timestamp: formatMsgTime(w.at),
    sentAt: w.at,
    status: w.failed ? 'failed' : 'sending',
    ...(w.file && picture(w.type)
      ? {
          media: {
            type: w.type === 'video' ? 'video' : 'image',
            uri: w.file.uri,
            ...(w.file.width && w.file.height ? { width: w.file.width, height: w.file.height } : {}),
            ...(w.file.durationMs ? { durationSec: Math.round(w.file.durationMs / 1000) } : {}),
          },
        }
      : {}),
    // Its card is made once it is there.
    ...(!w.failed && firstLink(w.text) ? { linkWait: true } : {}),
    ...mentions,
  }));
  return [...there, ...here];
}

/** How far apart the clocks of the phone and the server may be. */
const CLOCKS_MS = 60_000;

/**
 * The ones on their way that are in the channel already: the news of a post can
 * get here before the answer to sending it. Each with the post it became.
 */
export function landed(posts: ChannelPost[], waiting: PostOnItsWay[], me?: string): Map<string, string> {
  const out = new Map<string, string>();
  if (!me || waiting.length === 0) return out;
  const free = posts.filter((p) => p.authorId === me && p.createdAt);
  for (const w of waiting) {
    const at = free.findIndex(
      (p) => p.text === w.text && (p.type ?? 'text') === w.type && Date.parse(p.createdAt!) >= Date.parse(w.at) - CLOCKS_MS
        && (!w.file || (!!w.media_url && !!p.mediaUri?.endsWith(w.media_url))),
    );
    if (at >= 0) out.set(free.splice(at, 1)[0].id, w.id);
  }
  return out;
}
