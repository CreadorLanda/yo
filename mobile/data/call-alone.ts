/**
 * What it means to be alone in a call. The SFU only says that somebody is not in
 * the room, and that is so when they hang up, when their connection falls, and
 * for a moment for everybody when it is ours that begins again. Only the first
 * is the end of the call (#812).
 *
 * Without React and without the library, because the phone and the browser have
 * a call screen each and one rule between them.
 */

/** How long a lost connection is waited for. The server waits a little longer (awayFor in calls/gone.go). */
export const ALONE_MS = 30_000;
/** With a server that does not say who hangs up, being alone is the end, but for the moment in which our own connection begins again. */
export const SETTLE_MS = 1_500;

/**
 * How long somebody who hung up may still be shown in the room. After that they
 * are in it from another phone or the browser: what hung up was the first one.
 */
export const ELSEWHERE_MS = 3_000;
/** DisconnectReason.DUPLICATE_IDENTITY of the library: this person came in from another device. */
const MOVED = 2;

const LIVE = ['participantConnected', 'participantDisconnected', 'connectionStateChanged'] as const;

/** The part of a LiveKit room that is needed here. */
export type AloneRoom = {
  readonly state: string;
  readonly remoteParticipants: ReadonlyMap<string, unknown>;
  on(event: (typeof LIVE)[number] | 'disconnected', heard: (reason?: number) => void): unknown;
  off(event: (typeof LIVE)[number] | 'disconnected', heard: (reason?: number) => void): unknown;
};

export type AloneWatch = {
  /** The server says that somebody hung up. */
  left(userId: string): void;
  stop(): void;
};

export function watchAlone(
  room: AloneRoom,
  opts: {
    /** Whether this server says who hangs up. */
    tellsLeft: boolean;
    /** Nobody is heard because of a connection, theirs or ours, and it is being waited for. */
    onWaiting(waiting: boolean): void;
    /** The call is over. `lost`: not because somebody wanted it. */
    onOver(lost: boolean): void;
    /** The person goes on with the call on another device: it is over here only, and nobody hung up. */
    onMoved(): void;
  },
): AloneWatch {
  /** Who has been here and has not hung up. */
  const expected = new Set<string>();
  let here = new Set<string>();
  let begun = false;
  let waiting = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const leaving = new Map<string, ReturnType<typeof setTimeout>>();
  let done = false;

  const calm = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };
  const say = (now: boolean) => {
    if (waiting === now) return;
    waiting = now;
    opts.onWaiting(now);
  };
  const stop = () => {
    if (done) return;
    done = true;
    calm();
    leaving.forEach(clearTimeout);
    leaving.clear();
    LIVE.forEach((e) => room.off(e, look));
    room.off('disconnected', closed);
  };
  const over = (lost: boolean) => {
    stop();
    opts.onOver(lost);
  };

  function look() {
    if (done) return;
    const now = new Set(room.remoteParticipants.keys());
    // Only who comes in: somebody who hung up is still in the list for a moment.
    for (const id of now) if (!here.has(id)) expected.add(id);
    here = now;
    if (now.size) begun = true;
    if (!begun) return;
    // Why is said right after, by `closed`.
    if (room.state === 'disconnected') return calm();
    if (now.size) {
      calm();
      return say(room.state === 'reconnecting');
    }
    if (!expected.size) return over(false);
    if (room.state !== 'connected') {
      // Ours. The library goes on trying, and says so when it gives up.
      calm();
      return say(true);
    }
    if (opts.tellsLeft) say(true);
    timer ??= setTimeout(() => over(opts.tellsLeft), opts.tellsLeft ? ALONE_MS : SETTLE_MS);
  }

  function closed(reason?: number) {
    if (done) return;
    if (reason === MOVED) {
      stop();
      return opts.onMoved();
    }
    if (begun) over(expected.size > 0);
  }

  LIVE.forEach((e) => room.on(e, look));
  room.on('disconnected', closed);
  look();
  return {
    left(userId) {
      if (done || !expected.delete(userId)) return;
      // Whoever hangs up goes out of the room at once, and then there is nobody to wait for.
      if (here.has(userId)) {
        clearTimeout(leaving.get(userId));
        leaving.set(
          userId,
          setTimeout(() => {
            leaving.delete(userId);
            if (here.has(userId)) expected.add(userId);
          }, ELSEWHERE_MS),
        );
      }
      look();
    },
    stop,
  };
}
