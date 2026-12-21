import { parseCustomWink, type CustomWinkRef } from './custom-wink';

/**
 * Nudges and winks (#126), the two MSN Messenger features people still
 * remember by name.
 *
 * A nudge shakes the other person's screen, with a buzz and a sound. A wink is
 * a short animation that plays over the conversation. Both travel as an
 * ordinary end-to-end encrypted message whose body is a tiny JSON record:
 * `{"kind":"nudge"}` or `{"kind":"wink","wink":"kiss"}`.
 *
 * A wink can also be one the person made from a photo, a GIF or a video
 * (#680): `{"kind":"wink","custom":{…}}`, read by custom-wink.ts.
 *
 * Pure — no React, no theme. The screen decides how things look; this decides
 * what they are and when they should play.
 */

/** How long the nudge button rests after use. Mirrors NudgeCooldown in Go. */
export const NUDGE_COOLDOWN_MS = 15_000;

/**
 * How old a nudge or wink may be and still play when it arrives. A message
 * delivered late, after the phone was offline, is history: shaking the screen
 * for something sent an hour ago is not a nudge, it is a surprise.
 */
export const EFFECT_FRESH_MS = 60_000;

/** How long a wink stays on screen, entrance to exit. */
export const WINK_DURATION_MS = 2200;

export const WINK_IDS = ['kiss', 'hearts', 'laugh', 'party', 'fire', 'wave'] as const;
export type WinkId = (typeof WINK_IDS)[number];

/** Names of the expressive accents in the design system (`Palette.accent`). */
export type WinkAccent = 'pink' | 'red' | 'yellow' | 'purple' | 'teal' | 'green';

export type Wink = {
  id: WinkId;
  /** The big one in the middle. */
  emoji: string;
  /** The small ones that burst out of it. */
  particle: string;
  /** Tint of its tile and glow: accents are for expressive surfaces. */
  accent: WinkAccent;
};

export const WINKS: readonly Wink[] = [
  { id: 'kiss', emoji: '\u{1F48B}', particle: '\u{1F495}', accent: 'pink' },
  { id: 'hearts', emoji: '\u{1F496}', particle: '\u{2764}\u{FE0F}', accent: 'red' },
  { id: 'laugh', emoji: '\u{1F602}', particle: '\u{1F606}', accent: 'yellow' },
  { id: 'party', emoji: '\u{1F389}', particle: '\u{2728}', accent: 'purple' },
  { id: 'fire', emoji: '\u{1F525}', particle: '\u{1F525}', accent: 'red' },
  { id: 'wave', emoji: '\u{1F44B}', particle: '\u{1F44B}', accent: 'teal' },
];

export function isWinkId(value: unknown): value is WinkId {
  return typeof value === 'string' && (WINK_IDS as readonly string[]).includes(value);
}

export function winkById(id: WinkId): Wink {
  return WINKS.find((w) => w.id === id) ?? WINKS[0];
}

/** A wink to play: one of the six, or one someone made. */
export type WinkPlay = { wink: WinkId; custom?: undefined } | { custom: CustomWinkRef; wink?: undefined };

export type FunPayload =
  | { kind: 'nudge' }
  | { kind: 'wink'; wink: WinkId; custom?: undefined }
  | { kind: 'wink'; custom: CustomWinkRef; wink?: undefined };

/**
 * Read a decrypted body as a nudge or a wink, or null.
 *
 * Strict on purpose: the body came from someone else's phone, and a wink this
 * build does not know is not one to play.
 */
export function parseFunPayload(body: string | null | undefined): FunPayload | null {
  const s = body?.trim();
  if (!s || !s.startsWith('{')) return null;
  try {
    const parsed = JSON.parse(s) as { kind?: unknown; wink?: unknown; custom?: unknown };
    if (parsed?.kind === 'nudge') return { kind: 'nudge' };
    if (parsed?.kind === 'wink' && isWinkId(parsed.wink)) return { kind: 'wink', wink: parsed.wink };
    if (parsed?.kind === 'wink' && parsed.custom !== undefined) {
      const custom = parseCustomWink(parsed.custom);
      if (custom) return { kind: 'wink', custom };
    }
  } catch {
    /* not a record */
  }
  return null;
}

/** Should a nudge or wink sent at `createdAt` still play now? */
export function isFreshEffect(createdAt: string | null | undefined, now: number = Date.now()): boolean {
  if (!createdAt) return false;
  const at = new Date(createdAt).getTime();
  if (Number.isNaN(at)) return false;
  // A little slack for a phone whose clock runs ahead of the server's.
  return now - at <= EFFECT_FRESH_MS && at - now <= EFFECT_FRESH_MS;
}

/** Milliseconds left before another nudge may go, 0 when it may go now. */
export function nudgeCooldownLeft(lastSentAt: number | undefined, now: number = Date.now()): number {
  if (!lastSentAt) return 0;
  return Math.max(0, lastSentAt + NUDGE_COOLDOWN_MS - now);
}

/** The i18n key a notification uses for a nudge or a wink, or null. */
export function funNoticeKey(body: string | null | undefined): 'push.nudge' | 'push.wink' | null {
  const fun = parseFunPayload(body);
  if (!fun) return null;
  return fun.kind === 'nudge' ? 'push.nudge' : 'push.wink';
}

/**
 * The offsets of a nudge's shake, in points, one step every SHAKE_STEP_MS.
 * Wide and quick first, then settling — a window rattling, not a vibration.
 */
export const SHAKE_STEPS = [-14, 14, -12, 12, -9, 9, -6, 6, -3, 3, 0] as const;
export const SHAKE_STEP_MS = 42;

/** How many played winks a device remembers, so one never plays twice. */
export const PLAYED_WINKS_CAP = 300;

/**
 * Which waiting wink to play, now that some rows are on screen.
 *
 * A wink plays when it is read, not when it arrives: the person has to be
 * looking at it. Several waiting winks seen at once play as one — the newest,
 * since a queue of six animations is not fun for long — and all of them count
 * as seen.
 */
export function nextWinkToPlay<W = WinkId>(
  visibleIds: readonly string[],
  pending: ReadonlyMap<string, W>,
): { play: { id: string; wink: W } | null; seen: string[] } {
  const seen = visibleIds.filter((id) => pending.has(id));
  if (seen.length === 0) return { play: null, seen };
  // Server ids are numbers; the largest is the newest.
  const newest = [...seen].sort((a, b) => Number(b) - Number(a))[0];
  return { play: { id: newest, wink: pending.get(newest)! }, seen };
}

/** Add ids to a remembered list, oldest dropped past the cap. */
export function rememberPlayed(list: readonly string[], ids: readonly string[], cap = PLAYED_WINKS_CAP): string[] {
  const next = list.filter((id) => !ids.includes(id)).concat(ids);
  return next.length > cap ? next.slice(next.length - cap) : next;
}
