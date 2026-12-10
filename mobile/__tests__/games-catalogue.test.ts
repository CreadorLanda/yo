import { expect, test } from 'bun:test';
import { GAMES } from '../data/games';
import { replayGame, sortedMemberIds, type GameMessagePayload } from '../data/game';
import { lieCommitment } from '../data/game-commit';

/**
 * Only games that actually work belong in the catalogue.
 *
 * There were seven. Six drew their state from local random calls, so every
 * phone rolled its own dice and picked its own question — two people "playing
 * together" saw different games and neither could tell. That is worse than
 * having one game.
 */
test('o catalogo tem apenas jogos sincronizados', () => {
  expect(GAMES).toHaveLength(1);
  expect(GAMES[0].id).toBe('two_truths');
});

test('nada no catalogo depende de sorteio local', async () => {
  const src = await Bun.file('data/games.ts').text();
  for (const fake of ['pickTrivia', 'rollDice', 'pickWyr', 'pickNhie']) {
    expect(src, `${fake} ainda existe`).not.toContain(`export function ${fake}`);
  }
});

/**
 * The room is gone entirely, which is stronger than it not drawing a game.
 *
 * It never carried a byte of audio: a grid filled from bundled sample chats, a
 * 900 ms fake connect, and mute/camera buttons that toggled a colour. Voice and
 * video now open the call screen, and live opens a broadcast.
 */
test('a sala simulada nao voltou', async () => {
  expect(await Bun.file('app/hangout/[id].tsx').exists()).toBe(false);
});

test('nada aponta para a sala simulada', async () => {
  const linked: string[] = [];
  const glob = new Bun.Glob('{app,components}/**/*.tsx');
  for await (const file of glob.scan('.')) {
    if ((await Bun.file(file).text()).includes('/hangout/')) linked.push(file);
  }
  expect(linked).toEqual([]);
});

/**
 * The engine with two players: a pair is the commonest chat there is, and the
 * voice call plays it between exactly two people.
 */
test('dois jogadores jogam, e ambos os telemoveis veem o mesmo jogo', () => {
  const ids = sortedMemberIds(['b-user', 'a-user']);
  const start: GameMessagePayload = {
    kind: 'game', game: 'two-truths', action: 'start', seed: 'seed-xyz', maxRounds: 3,
  };

  const mine = replayGame([start], ids);
  // The same stream, replayed on the other phone, is the same game.
  const theirs = replayGame([start], sortedMemberIds(['a-user', 'b-user']));
  expect(theirs.authorId).toBe(mine.authorId!);
  expect(mine.active).toBe(true);
  expect(ids).toContain(mine.authorId!);

  // The turn moves to the other player rather than sticking.
  const author = mine.authorId!;
  const guesser = ids.find((i) => i !== author)!;
  const after = replayGame(
    [
      start,
      { kind: 'game', game: 'two-truths', action: 'statements', playerId: author, round: 1,
        statements: ['a', 'b', 'c'], commit: lieCommitment(1, 1, 'n') },
      { kind: 'game', game: 'two-truths', action: 'vote', playerId: guesser, round: 1, index: 1 },
      { kind: 'game', game: 'two-truths', action: 'reveal', playerId: author, round: 1, lieIndex: 1, nonce: 'n' },
      { kind: 'game', game: 'two-truths', action: 'next', playerId: guesser, round: 1 },
    ],
    ids,
  );
  expect(after.round).toBe(2);
  expect(after.authorId).toBe(guesser);
  expect(after.scoreboard).toEqual({ [guesser]: 1 });
});

test('nada do jogo antigo sobrevive no motor, na sala ou nas traducoes', async () => {
  for (const file of ['data/game.ts', 'components/game/game-room.tsx', 'data/games.ts']) {
    const src = await Bun.file(file).text();
    expect(src, file).not.toMatch(/spinWheel|TruthOrDare|choose'|challenge'/);
  }
  for (const loc of ['i18n/locales/pt.ts', 'i18n/locales/en.ts']) {
    const src = await Bun.file(loc).text();
    expect(src, loc).not.toMatch(/spin_again|awaiting_challenge|record_proof|mark_done|their_turn/);
  }
});
