import type { Live } from '@/data/api/lives';

/**
 * Whether a failed "go live" means one is already on air in that place, as
 * opposed to something actually broken. The API answers 409 `already_live`
 * and the client wraps it in an `Error` whose message carries the code.
 */
export function isAlreadyLive(err: unknown): boolean {
  return err instanceof Error && /already_live/.test(err.message);
}

/**
 * The running broadcast in the chat or channel someone tried to start one in.
 *
 * At most one place is given, same as `startLive`; a live belongs to at most
 * one chat or channel, so at most one matches. With no place — a live from
 * Stories — it is the caller's own: the server allows one per host, and the
 * usual reason for `already_live` is that the app closed mid-live.
 */
export function findRunningLive(
  lives: Live[],
  place: { chatId?: string; channelId?: string },
  me?: string,
): Live | undefined {
  const home = place.chatId !== undefined || place.channelId !== undefined;
  return lives.find(
    (l) =>
      !l.ended_at &&
      ((place.chatId !== undefined && l.chat_id === place.chatId) ||
        (place.channelId !== undefined && l.channel_id === place.channelId) ||
        (!home && me !== undefined && l.host_id === me && !l.chat_id && !l.channel_id)),
  );
}
