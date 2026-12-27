import { hint } from './hint';
import type { Player, Room, Turns } from './types';

/** What is kept in the room, under `turn`: who it is, where they sit, and how many turns there have been. */
type Kept = { id: string; seat: number; count: number };

export function turnsOf(room: Room, tell: (player: Player | null) => void): Turns & { peek(): void } {
  const kept = () => room.get<Kept>('turn') ?? { id: '', seat: -1, count: 0 };
  const after = (seat: number): Player | null => room.players.find((p) => p.seat! > seat) ?? room.players[0] ?? null;
  /** Every phone works it out the same way, so whoever leaves in their turn holds nobody back, not even for a moment. */
  const current = () => room.players.find((p) => p.id === kept().id) ?? after(kept().seat);
  const give = (to: Player | null, count: number) => to && room.set('turn', { id: to.id, seat: to.seat, count });
  const place = () => `${current()?.id} ${kept().count}`;
  let was = place();
  return {
    get player() {
      return current();
    },
    get isMine() {
      return !!current()?.isMe;
    },
    get count() {
      return kept().count;
    },
    next(to) {
      const now = current();
      if (now?.isMe || room.isHost) give(to ?? after(now?.seat ?? -1), kept().count + 1);
      else hint('turns.next did nothing: it is not your turn. See turns.isMine.');
    },
    peek() {
      const { id, count } = kept();
      // The host writes down that the turn went on, so that it does not go back to whoever left if they return.
      if (id && room.isHost && current()?.id !== id) give(current(), count);
      if (place() === was) return;
      was = place();
      tell(current());
    },
  };
}
