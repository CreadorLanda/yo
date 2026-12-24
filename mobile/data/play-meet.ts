import { router } from 'expo-router';

import { joinTable, meetInChat, type GameId, type PlayTable } from '@/data/api/play';
import { showTable } from '@/data/play-store';

type Tap = {
  chatId: string;
  game: GameId;
  /** The table that was shown for it, if there was one. */
  seat?: string;
  /** Tells the chat about it. `opened`: the table is new, and nobody else knows of it. */
  tell?: (game: GameId, opened: boolean) => void;
};

/** The seat at one table, or nothing if it closed or filled up since it was shown. */
const sitAt = (id: string) => joinTable(id).then((r) => r.table, () => undefined);

/**
 * A tap on a game in a conversation, in the list or on a card. It leads to the
 * table that was shown, or to the one the server finds or opens for the chat,
 * so it never ends on a table that has gone.
 */
export async function goToGame({ chatId, game, seat, tell }: Tap): Promise<void> {
  const shown = seat ? await sitAt(seat) : undefined;
  const table: PlayTable & { opened?: boolean } = shown ?? (await meetInChat(chatId, game));
  showTable(table);
  tell?.(game, table.opened === true);
  router.push(`/play/${table.id}`);
}
