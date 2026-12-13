/**
 * Games that can be played in a room.
 *
 * There used to be seven. Six of them were not games: trivia, dice,
 * would-you-rather, quick draw, emoji race and never-have-I all drew their
 * state from local random calls — `pickTrivia()`, `rollDice()` — so every
 * phone rolled its own dice and showed its own question. Two people "playing
 * together" saw different things and neither could tell.
 *
 * One is left: Verdade ou mentira (two truths and a lie) replays a
 * deterministic event stream carried on the encrypted message channel, so
 * every device derives the same state from the same events. See data/game.ts.
 * It replaced Truth or Dare, which was a different game (issue #277).
 */

export type GameId = 'two_truths';

export type GameDef = {
  id: GameId;
  icon: string;
  /** i18n key for the game name, e.g. game.title */
  nameKey: string;
  color: string;
  maxPlayers: number;
};

export const GAMES: GameDef[] = [
  {
    id: 'two_truths',
    icon: 'help-circle',
    nameKey: 'game.title',
    color: '#4F46E5',
    // One author per round; more than a dozen and most people are watching.
    maxPlayers: 12,
  },
];
