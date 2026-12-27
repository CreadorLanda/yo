/**
 * What the preview of a shared bot or live link offers (#349). Pure, so the
 * choices are testable without a device. Opening a link never acts: talking
 * to a bot, adding it somewhere or joining a live is each its own tap.
 */
export type BotLinkAction = 'manage' | 'unavailable' | 'chat';

export function botLinkAction(bot: { owner_id?: string; suspended?: boolean }, me: string | null): BotLinkAction {
  // The owner's own bot opens its management screen; no one else may see it.
  if (me && bot.owner_id === me) return 'manage';
  if (bot.suspended) return 'unavailable';
  return 'chat';
}

export type LiveLinkAction = 'watch' | 'ended';

export function liveLinkAction(live: { ended_at?: string | null }): LiveLinkAction {
  return live.ended_at ? 'ended' : 'watch';
}

/** `1:05:09` or `5:09`, for how long a live has been going. */
export function liveElapsed(startedAt: string, now: number = Date.now()): string {
  const s = Math.max(0, Math.floor((now - Date.parse(startedAt)) / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = (s % 60).toString().padStart(2, '0');
  return h > 0 ? `${h}:${m.toString().padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}
