import { getScores, postScore } from '@/data/api/creations';
import { firstName } from '@/data/play-model';
import { readKept, readStanding, type Scope, type Standing } from '@/data/web-games/board-model';
import type { WebGame } from '@/data/web-games/model';

/** The board a result goes to when the game has only one. */
const onlyOne = (game: Pick<WebGame, 'boards'>) => (game.boards.length === 1 ? game.boards[0].id : undefined);

/** A board that is not in the manifest is nobody's. */
function boardOf(game: Pick<WebGame, 'boards'>, asked: string | undefined): string {
  const id = asked ?? onlyOne(game);
  if (!id || !game.boards.some((b) => b.id === id)) throw new Error('no_board');
  return id;
}

/** What a game says that somebody did: on the board of the chat it was opened in, and among everybody. */
export async function submitScore(game: WebGame, { board, score }: { board?: string; score: number }, chatId?: string): Promise<{ best: number; rank?: number }> {
  const kept = readKept(await postScore(game.id, { board: boardOf(game, board), score, ...(chatId ? { chat_id: chatId } : {}) }));
  if (!kept) throw new Error('failed');
  return { best: kept.best, ...(kept.rank ? { rank: kept.rank } : {}) };
}

/** What a game sees of a board: a place, a first name and a number. Not who they are. */
export async function readScores(game: WebGame, { board, scope, limit }: { board?: string; scope: Scope; limit: number }, chatId?: string): Promise<{ rank: number; name: string; score: number; me: boolean }[]> {
  // With no chat there are still the people whom this person talks to.
  const at = scope === 'chat' && !chatId ? 'friends' : scope;
  const { rows } = await standing(game.id, boardOf(game, board), at, chatId);
  return rows.slice(0, limit).map((r) => ({ rank: r.rank, name: firstName(r), score: r.score, me: r.me }));
}

export async function standing(game: string, board: string, scope: Scope, chatId?: string): Promise<Standing> {
  const it = readStanding(await getScores(game, { board, scope, ...(scope === 'chat' ? { chat_id: chatId } : {}) }));
  if (!it) throw new Error('failed');
  return it;
}
