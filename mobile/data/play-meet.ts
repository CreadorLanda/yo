import { router } from 'expo-router';

import { inviteToTable, joinTable, meetInChat, type GameId, type PlayTable } from '@/data/api/play';
import { getCurrentUser } from '@/data/auth-store';
import { askRival, playersWith, type Rival } from '@/data/opponent';
import { GAME_PLAYERS } from '@/data/play-model';
import { showTable } from '@/data/play-store';

type Tap = {
  chatId: string;
  game: GameId;
  /** The table that was shown for it, if there was one. */
  seat?: string;
  /** Tells the chat about it. `opened`: the table is new, and nobody else knows of it. */
  tell?: (game: GameId, opened: boolean) => void;
  /** The others in a group: at a game for two, one of them is chosen. */
  rivals?: readonly Rival[];
};

/** The seat at one table, or nothing if it closed or filled up since it was shown. */
const sitAt = (id: string) => joinTable(id).then((r) => r.table, () => undefined);

/**
 * A tap on a game in a conversation, in the list or on a card. It leads to the
 * table that was shown, or to the one the server finds or opens for the chat,
 * so it never ends on a table that has gone.
 */
export async function goToGame({ chatId, game, seat, tell, rivals = [] }: Tap): Promise<void> {
  const shown = seat ? await sitAt(seat) : undefined;
  const rival = !shown && GAME_PLAYERS[game]?.max === 2 ? await askRival(rivals) : [];
  if (!rival) return;
  const players = playersWith(getCurrentUser()?.id, rival);
  const table: PlayTable & { opened?: boolean } = shown ?? (await meetInChat(chatId, game, players));
  // They are called to it: the message in the group is for everybody.
  if (players && table.opened) void inviteToTable(table.id, [...rival]).catch(() => {});
  showTable(table);
  tell?.(game, table.opened === true);
  router.push(`/play/${table.id}`);
}
