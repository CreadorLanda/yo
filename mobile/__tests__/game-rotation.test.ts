import { expect, test } from 'bun:test';
import { lieCommitment } from '@/data/game-commit';
import { nextPlayer, pickPlayer, replayGame, type GameMessagePayload } from '@/data/game';

const MEMBERS = ['u-alice', 'u-bob', 'u-carol'].sort();
const NONCE = '11'.repeat(16);
const G = { kind: 'game', game: 'two-truths' } as const;
const START: GameMessagePayload = { ...G, action: 'start', seed: 'seed-abc', maxRounds: 5 };

/** One whole round, as the room emits it: author writes, all vote, reveal, next. */
function playRound(authorId: string, round: number, ids: string[]): GameMessagePayload[] {
  const guessers = ids.filter((m) => m !== authorId);
  return [
    {
      ...G, action: 'statements', playerId: authorId, round,
      statements: ['um', 'dois', 'três'], commit: lieCommitment(round, 0, NONCE),
    },
    ...guessers.map((g): GameMessagePayload => ({ ...G, action: 'vote', playerId: g, round, index: 0 })),
    { ...G, action: 'reveal', playerId: authorId, round, lieIndex: 0, nonce: NONCE },
    { ...G, action: 'next', playerId: guessers[0], round },
  ];
}

test('um jogo inteiro percorre as cinco rondas e ninguem escreve duas vezes seguidas', () => {
  const events: GameMessagePayload[] = [START];
  let s = replayGame(events, MEMBERS);
  const seen: string[] = [];

  for (let r = 1; r <= 5; r++) {
    expect(s.ended).toBe(false);
    expect(s.round).toBe(r);
    seen.push(s.authorId!);
    events.push(...playRound(s.authorId!, r, MEMBERS));
    s = replayGame(events, MEMBERS);
  }

  expect(s.ended).toBe(true);
  expect(s.history).toHaveLength(5);
  for (let i = 1; i < seen.length; i++) expect(seen[i]).not.toBe(seen[i - 1]);
});

test('a ordem dos membros nao muda quem escreve', () => {
  const a = replayGame([START], MEMBERS);
  const b = replayGame([START], [...MEMBERS].reverse().sort());
  expect(b.authorId).toBe(a.authorId);
});

test('nextPlayer nunca repete o anterior quando ha alternativa', () => {
  for (let r = 1; r < 40; r++) {
    const prev = MEMBERS[pickPlayer(START.seed as string, r, MEMBERS)];
    const idx = nextPlayer('seed-abc', r, MEMBERS, prev);
    expect(MEMBERS[idx]).not.toBe(prev);
  }
  // With one member there is no alternative, and it must not loop forever.
  expect(nextPlayer('seed-abc', 1, ['solo'], 'solo')).toBe(0);
  expect(pickPlayer('seed-abc', 1, [])).toBe(-1);
});
