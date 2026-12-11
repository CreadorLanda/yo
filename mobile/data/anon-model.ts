import type { AnonConversation, AnonParticipant } from '@/data/api/anon';

/**
 * Pure rules for anonymous conversations, so they are tested without a
 * device or a server.
 */

/** Expiry choices offered in the app, in seconds. The server takes 5 min to 24 h. */
export const ANON_TTL_OPTIONS = [3600, 6 * 3600, 12 * 3600, 24 * 3600] as const;
export const ANON_DEFAULT_TTL = 24 * 3600;

/**
 * How a participant is shown. An alias is "Anónimo#N" in every language: it
 * is a name, not a sentence.
 */
export function participantLabel(p: AnonParticipant | undefined, fallback = 'Anónimo'): string {
  if (!p) return fallback;
  if (p.anonymous) return `Anónimo#${p.alias_no ?? '?'}`;
  return p.display_name || (p.username ? `@${p.username}` : fallback);
}

/** The other side of a DM, as the caller sees them. */
export function dmPeer(c: AnonConversation): AnonParticipant | undefined {
  return c.participants?.find((p) => !p.is_me);
}

/** Title for a row or header: the group's title, or who the DM is with. */
export function conversationTitle(c: AnonConversation): string {
  if (c.kind === 'group') return c.title || 'Anónimo';
  return participantLabel(dmPeer(c));
}

/** "1h", "6h", "24h", "5 min": short, the same in both languages. */
export function ttlLabel(seconds: number): string {
  if (seconds % 3600 === 0) return `${seconds / 3600}h`;
  return `${Math.round(seconds / 60)} min`;
}

/**
 * Time left before a message disappears, by the server's deadline. The
 * device clock only decides what to show; the server already refuses to
 * serve anything past it.
 */
export function remainingLabel(expiresAt: string, now = Date.now()): string | null {
  const ms = Date.parse(expiresAt) - now;
  if (!Number.isFinite(ms) || ms <= 0) return null;
  const min = Math.ceil(ms / 60000);
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)}h`;
}

/** Messages still alive, so a screen left open drops what expired. */
export function liveMessages<T extends { expires_at: string }>(list: T[], now = Date.now()): T[] {
  return list.filter((m) => Date.parse(m.expires_at) > now);
}

/** Merge new messages into a list by id, keeping order. */
export function mergeMessages<T extends { id: number }>(list: T[], incoming: T[]): T[] {
  if (incoming.length === 0) return list;
  const byId = new Map(list.map((m) => [m.id, m]));
  for (const m of incoming) byId.set(m.id, m);
  return [...byId.values()].sort((a, b) => a.id - b.id);
}
