import { expect, test } from 'bun:test';

import {
  MAX_ROUNDS,
  STATEMENT_MAX,
  allVoted,
  extractGamePayloads,
  isHiddenGameEvent,
  isLegacyGamePayload,
  newNonce,
  newSeed,
  normalizeStatements,
  parseGamePayload,
  pickPlayer,
  replayGame,
  sortedMemberIds,
  type GameMessagePayload,
} from '../data/game';
import { createHash } from 'node:crypto';

import { lieCommitment, sha512Hex } from '../data/game-commit';

const MEMBERS = sortedMemberIds(['ana', 'bia', 'leo']);
const TWO = sortedMemberIds(['ana', 'bia']);
const SEED = 'aabbccddeeff00112233445566778899';
const NONCE = '00112233445566778899aabbccddeeff';
const STATEMENTS = ['Já morei em Luanda', 'Tenho três irmãos', 'Nunca comi pizza'];

const G = { kind: 'game', game: 'two-truths' } as const;
const START: GameMessagePayload = { ...G, action: 'start', seed: SEED, maxRounds: 3 };

const authorOf = (ids: string[], round = 1) => ids[pickPlayer(SEED, round, ids)];
const statements = (playerId: string, round = 1, lie = 2): GameMessagePayload => ({
  ...G,
  action: 'statements',
  playerId,
  round,
  statements: STATEMENTS,
  commit: lieCommitment(round, lie, NONCE),
});
const vote = (playerId: string, index: number, round = 1): GameMessagePayload => ({
  ...G, action: 'vote', playerId, round, index,
});
const reveal = (playerId: string, lieIndex = 2, round = 1, nonce = NONCE): GameMessagePayload => ({
  ...G, action: 'reveal', playerId, round, lieIndex, nonce,
});
const end = (playerId: string): GameMessagePayload => ({ ...G, action: 'end', playerId });
const skip = (playerId: string, round = 1): GameMessagePayload => ({ ...G, action: 'skip', playerId, round });
const next = (playerId: string, round = 1): GameMessagePayload => ({
  ...G, action: 'next', playerId, round,
});

test('the hash agrees with an independent SHA-512, first 256 bits, on odd inputs', () => {
  for (const input of ['', 'abc', 'a'.repeat(111), 'a'.repeat(112), 'a'.repeat(128), 'é', '1:2:nonce', '日本語 ✓']) {
    expect(sha512Hex(input)).toBe(createHash('sha512').update(input, 'utf8').digest('hex').slice(0, 64));
  }
});

test('a commitment depends on the round, the lie and the nonce', () => {
  const base = lieCommitment(1, 2, 'n');
  expect(base).toMatch(/^[0-9a-f]{64}$/);
  expect(lieCommitment(2, 2, 'n')).not.toBe(base);
  expect(lieCommitment(1, 1, 'n')).not.toBe(base);
  expect(lieCommitment(1, 2, 'm')).not.toBe(base);
  expect(lieCommitment(1, 2, 'n')).toBe(base);
});

test('seed and nonce are distinct hex strings', () => {
  expect(newSeed()).toMatch(/^[0-9a-f]{32}$/);
  expect(newNonce()).not.toBe(newNonce());
});

test('start: activates, picks the round 1 author deterministically', () => {
  const s = replayGame([START], MEMBERS);
  expect(s.active).toBe(true);
  expect(s.phase).toBe('writing');
  expect(s.round).toBe(1);
  expect(s.authorId).toBe(authorOf(MEMBERS));
  // Same stream, members given in another order -> same game on the other phone.
  expect(replayGame([START], sortedMemberIds(['leo', 'ana', 'bia'])).authorId).toBe(s.authorId);
});

test('start with fewer than two players waits in the lobby until a join', () => {
  const lobby = replayGame([{ ...START, playerId: 'ana', playerIds: ['ana'] }], ['ana']);
  expect(lobby.phase).toBe('lobby');
  expect(lobby.authorId).toBeNull();

  const joined = replayGame(
    [{ ...START, playerId: 'ana', playerIds: ['ana'] }, { ...G, action: 'join', playerId: 'bia' }],
    ['ana'],
  );
  expect(joined.phase).toBe('writing');
  expect(joined.playerIds).toEqual(['ana', 'bia']);
});

test('join after the round began is ignored', () => {
  const s = replayGame([START, { ...G, action: 'join', playerId: 'zed' }], TWO);
  expect(s.playerIds).toEqual(TWO);
});

test('statements: only the author, once, in the right round', () => {
  const author = authorOf(MEMBERS);
  const other = MEMBERS.find((m) => m !== author)!;

  expect(replayGame([START, statements(other)], MEMBERS).phase).toBe('writing');
  expect(replayGame([START, statements(author, 2)], MEMBERS).phase).toBe('writing');

  const s = replayGame([START, statements(author)], MEMBERS);
  expect(s.phase).toBe('voting');
  expect(s.statements).toEqual(STATEMENTS);
  expect(s.lieIndex).toBeNull();

  // A second set of statements cannot replace the committed ones.
  const again = replayGame(
    [START, statements(author), { ...statements(author), statements: ['a', 'b', 'c'] } as GameMessagePayload],
    MEMBERS,
  );
  expect(again.statements).toEqual(STATEMENTS);
});

test('the lie index is not in the stream state before the reveal', () => {
  const author = authorOf(MEMBERS);
  const s = replayGame([START, statements(author, 1, 1)], MEMBERS);
  expect(s.lieIndex).toBeNull();
  expect(JSON.stringify(s)).not.toContain(NONCE);
  expect(s.commit).toBe(lieCommitment(1, 1, NONCE));
});

test('bad statements are ignored', () => {
  const author = authorOf(MEMBERS);
  const bad = (st: string[]) =>
    replayGame([START, { ...statements(author), statements: st } as GameMessagePayload], MEMBERS).phase;
  expect(bad(['a', 'b'])).toBe('writing');
  expect(bad(['a', 'b', '  '])).toBe('writing');
  expect(bad(['a', 'b', 'A'])).toBe('writing');
  expect(bad(['a', 'b', 'x'.repeat(STATEMENT_MAX + 1)])).toBe('writing');
  expect(bad(['a', 'b', 'c'])).toBe('voting');
  expect(
    replayGame([START, { ...statements(author), commit: 'nope' } as GameMessagePayload], MEMBERS).phase,
  ).toBe('writing');
});

test('normalizeStatements trims and requires three distinct statements', () => {
  expect(normalizeStatements([' a ', 'b', 'c'])).toEqual(['a', 'b', 'c']);
  expect(normalizeStatements(['a', 'a', 'c'])).toBeNull();
  expect(normalizeStatements('abc')).toBeNull();
  expect(normalizeStatements(['a', 1, 'c'])).toBeNull();
  expect(normalizeStatements(['x'.repeat(STATEMENT_MAX), 'b', 'c'])).not.toBeNull();
});

test('votes: first vote wins, author cannot vote, strangers and bad indexes ignored', () => {
  const author = authorOf(MEMBERS);
  const [g1, g2] = MEMBERS.filter((m) => m !== author);
  const base = [START, statements(author)];

  expect(replayGame([...base, vote(author, 0)], MEMBERS).votes).toEqual({});
  expect(replayGame([...base, vote('stranger', 0)], MEMBERS).votes).toEqual({});
  expect(replayGame([...base, vote(g1, 3)], MEMBERS).votes).toEqual({});
  expect(replayGame([...base, vote(g1, -1)], MEMBERS).votes).toEqual({});
  expect(replayGame([...base, vote(g1, 0.5)], MEMBERS).votes).toEqual({});
  expect(replayGame([...base, vote(g1, 0, 2)], MEMBERS).votes).toEqual({});

  const s = replayGame([...base, vote(g1, 0), vote(g1, 2), vote(g1, 0), vote(g2, 1)], MEMBERS);
  expect(s.votes).toEqual({ [g1]: 0, [g2]: 1 });
  expect(allVoted(s)).toBe(true);
});

test('votes before the statements are ignored', () => {
  const author = authorOf(TWO);
  const guesser = TWO.find((m) => m !== author)!;
  expect(replayGame([START, vote(guesser, 0), statements(author)], TWO).votes).toEqual({});
});

test('reveal scores guessers who found the lie and the author per fooled guesser', () => {
  const author = authorOf(MEMBERS);
  const [g1, g2] = MEMBERS.filter((m) => m !== author);
  const s = replayGame(
    [START, statements(author, 1, 2), vote(g1, 2), vote(g2, 0), reveal(author, 2)],
    MEMBERS,
  );
  expect(s.phase).toBe('revealed');
  expect(s.lieIndex).toBe(2);
  expect(s.scoreboard).toEqual({ [g1]: 1, [author]: 1 });
  expect(s.history).toHaveLength(1);
  expect(s.history[0].points).toEqual({ [g1]: 1, [author]: 1 });
});

test('reveal: wrong player, wrong round, duplicate and late votes do not change the score', () => {
  const author = authorOf(TWO);
  const guesser = TWO.find((m) => m !== author)!;
  const base = [START, statements(author), vote(guesser, 1)];

  expect(replayGame([...base, reveal(guesser)], TWO).phase).toBe('voting');
  expect(replayGame([...base, reveal(author, 2, 2)], TWO).phase).toBe('voting');

  const s = replayGame([...base, reveal(author), reveal(author), vote(guesser, 2)], TWO);
  expect(s.scoreboard).toEqual({ [author]: 1 });
  expect(s.history).toHaveLength(1);
  expect(s.votes).toEqual({ [guesser]: 1 });
});

test('commitment mismatch: reveal is ignored and flagged, a valid one still works', () => {
  const author = authorOf(TWO);
  const guesser = TWO.find((m) => m !== author)!;
  const base = [START, statements(author, 1, 2), vote(guesser, 2)];

  // The author committed to statement 2 but tries to claim statement 0.
  const cheated = replayGame([...base, reveal(author, 0)], TWO);
  expect(cheated.phase).toBe('voting');
  expect(cheated.revealRejected).toBe(true);
  expect(cheated.scoreboard).toEqual({});
  // Wrong nonce is rejected too.
  expect(replayGame([...base, reveal(author, 2, 1, 'ff'.repeat(16))], TWO).revealRejected).toBe(true);

  const fixed = replayGame([...base, reveal(author, 0), reveal(author, 2)], TWO);
  expect(fixed.phase).toBe('revealed');
  expect(fixed.revealRejected).toBe(false);
  expect(fixed.scoreboard).toEqual({ [guesser]: 1 });
});

test('reveal with an out-of-range lie index is ignored without a flag', () => {
  const author = authorOf(TWO);
  const s = replayGame([START, statements(author), reveal(author, 7)], TWO);
  expect(s.phase).toBe('voting');
  expect(s.revealRejected).toBe(false);
});

test('next advances the round to a different author, ignoring repeats and wrong rounds', () => {
  const a1 = authorOf(TWO);
  const g = TWO.find((m) => m !== a1)!;
  const upToReveal = [START, statements(a1), vote(g, 2), reveal(a1)];

  expect(replayGame([...upToReveal, next(g, 2)], TWO).round).toBe(1);
  expect(replayGame([...upToReveal, next('stranger')], TWO).round).toBe(1);

  const s = replayGame([...upToReveal, next(g), next(a1), next(g)], TWO);
  expect(s.round).toBe(2);
  expect(s.phase).toBe('writing');
  expect(s.authorId).toBe(g);
  expect(s.statements).toBeNull();
  expect(s.votes).toEqual({});
  expect(s.scoreboard).toEqual({ [g]: 1 });
});

test('next is ignored before the reveal', () => {
  const a1 = authorOf(TWO);
  expect(replayGame([START, next(a1)], TWO).round).toBe(1);
  expect(replayGame([START, statements(a1), next(a1)], TWO).phase).toBe('voting');
});

test('a full game ends after maxRounds with a scoreboard and a winner', () => {
  const events: GameMessagePayload[] = [START];
  let s = replayGame(events, TWO);
  for (let r = 1; r <= 3; r++) {
    const author = s.authorId!;
    const guesser = TWO.find((m) => m !== author)!;
    events.push(statements(author, r), vote(guesser, 2, r), reveal(author, 2, r), next(guesser, r));
    s = replayGame(events, TWO);
  }
  expect(s.ended).toBe(true);
  expect(s.phase).toBe('ended');
  expect(s.round).toBe(3);
  // The guesser always found the lie: 3 points shared across rounds, nobody left at 0.
  const total = Object.values(s.scoreboard).reduce((a, b) => a + b, 0);
  expect(total).toBe(3);
  expect(s.winnerIds.length).toBeGreaterThan(0);
  // Events after the end do nothing.
  const after = replayGame([...events, vote('ana', 0, 3), next('ana', 3)], TWO);
  expect(after.scoreboard).toEqual(s.scoreboard);
});

test('maxRounds is capped at MAX_ROUNDS', () => {
  expect(replayGame([{ ...START, maxRounds: 99 }], TWO).maxRounds).toBe(MAX_ROUNDS);
  expect(replayGame([{ ...START, maxRounds: 0 }], TWO).maxRounds).toBe(1);
});

test('end finishes the game; a tie has no single winner', () => {
  const a1 = authorOf(TWO);
  const g = TWO.find((m) => m !== a1)!;
  const tie = replayGame([START, statements(a1), vote(g, 0), reveal(a1, 2), end(a1)], TWO);
  // Guesser was wrong -> author 1, guesser 0: author wins alone.
  expect(tie.winnerId).toBe(a1);

  const tied = replayGame(
    [START, statements(a1), vote(g, 2), reveal(a1, 2), next(g), statements(g, 2), vote(a1, 2, 2), reveal(g, 2, 2), end(a1)],
    TWO,
  );
  expect(tied.scoreboard).toEqual({ [g]: 1, [a1]: 1 });
  expect(tied.winnerId).toBeNull();
  expect(tied.winnerIds).toEqual(TWO);

  const nobody = replayGame([START, end(a1)], TWO);
  expect(nobody.ended).toBe(true);
  expect(nobody.winnerIds).toEqual([]);
});

test('a new start resets everything', () => {
  const a1 = authorOf(TWO);
  const s = replayGame([START, statements(a1), { ...START, seed: 'other-seed' }], TWO);
  expect(s.phase).toBe('writing');
  expect(s.statements).toBeNull();
  expect(s.seed).toBe('other-seed');
  expect(s.history).toEqual([]);
});

test('events before any start are ignored', () => {
  const s = replayGame([vote('ana', 0), statements('ana'), reveal('ana'), next('ana')], TWO);
  expect(s.active).toBe(false);
  expect(s.phase).toBe('lobby');
});

test('parseGamePayload rejects bad payloads and old-game payloads', () => {
  expect(parseGamePayload(null)).toBeNull();
  expect(parseGamePayload('x')).toBeNull();
  expect(parseGamePayload({ kind: 'game', game: 'two-truths', action: 'boom' })).toBeNull();
  expect(parseGamePayload({ kind: 'game', game: 'two-truths', action: 'start', seed: '', maxRounds: 3 })).toBeNull();
  expect(parseGamePayload({ kind: 'game', game: 'two-truths', action: 'vote', playerId: 'a', round: 1 })).toBeNull();
  expect(parseGamePayload({ kind: 'game', game: 'two-truths', action: 'vote', playerId: 'a', round: 1, index: 1.5 })).toBeNull();
  expect(
    parseGamePayload({ kind: 'game', game: 'two-truths', action: 'statements', playerId: 'a', round: 1, statements: ['a', 'b'], commit: 'x' }),
  ).toBeNull();
  expect(parseGamePayload({ ...statements('a'), commit: 'zz' })).toBeNull();
  expect(parseGamePayload(statements('a'))).toEqual(statements('a'));
  expect(parseGamePayload({ ...vote('a', 1), extra: 1 })).toEqual(vote('a', 1));
  expect(parseGamePayload(reveal('a'))).toEqual(reveal('a'));
  expect(parseGamePayload(next('a'))).toEqual(next('a'));
  expect(parseGamePayload({ kind: 'game', game: 'two-truths', action: 'end' })).toBeNull();
  expect(parseGamePayload(end('a'))).toEqual(end('a'));
  expect(parseGamePayload(skip('a'))).toEqual(skip('a'));
  expect(parseGamePayload({ ...G, action: 'skip', playerId: 'a' })).toBeNull();
});

test('messages of the old game still parse safely: ignored by the engine, flagged as legacy', () => {
  const legacy = { kind: 'game', game: 'truth-or-dare', action: 'start', seed: 'x', maxRounds: 3 };
  expect(parseGamePayload(legacy)).toBeNull();
  expect(isLegacyGamePayload(legacy)).toBe(true);
  expect(isLegacyGamePayload(START)).toBe(false);
  expect(isLegacyGamePayload(null)).toBe(false);

  const msgs = [
    { attachment: { kind: 'game', ...legacy } },
    { attachment: { kind: 'poll' } },
    { attachment: null },
    { attachment: { ...START, kind: 'game' } },
  ];
  expect(extractGamePayloads(msgs)).toHaveLength(1);
  expect(replayGame(extractGamePayloads(msgs), TWO).active).toBe(true);
});

test('only the invite shows in the chat thread; moves and old games are not hidden by mistake', () => {
  expect(isHiddenGameEvent(START)).toBe(false);
  expect(isHiddenGameEvent(vote('a', 0))).toBe(true);
  expect(isHiddenGameEvent(statements('a'))).toBe(true);
  expect(isHiddenGameEvent({ kind: 'game', game: 'truth-or-dare', action: 'done' })).toBe(false);
  expect(isHiddenGameEvent(undefined)).toBe(false);
});

test('end only counts when a player of the game sends it', () => {
  const a1 = authorOf(TWO);
  expect(replayGame([START, end('stranger')], TWO).ended).toBe(false);
  expect(replayGame([START, end(a1)], TWO).ended).toBe(true);
  // An end with no sender (old shape) is not even parsed.
  expect(extractGamePayloads([{ attachment: { kind: 'game', ...G, action: 'end' } }])).toEqual([]);
});

test('skip: only the author, only while voting; nobody scores and the lie stays unknown', () => {
  const a1 = authorOf(TWO);
  const g = TWO.find((m) => m !== a1)!;
  const base = [START, statements(a1, 1, 2), vote(g, 2)];

  expect(replayGame([START, skip(a1)], TWO).phase).toBe('writing');
  expect(replayGame([...base, skip(g)], TWO).phase).toBe('voting');
  expect(replayGame([...base, skip(a1, 2)], TWO).phase).toBe('voting');

  const s = replayGame([...base, skip(a1)], TWO);
  expect(s.phase).toBe('revealed');
  expect(s.skipped).toBe(true);
  expect(s.lieIndex).toBeNull();
  expect(s.scoreboard).toEqual({});
  expect(s.history[0].lieIndex).toBeNull();
  // A reveal after the skip changes nothing.
  expect(replayGame([...base, skip(a1), reveal(a1, 2)], TWO).scoreboard).toEqual({});

  const n = replayGame([...base, skip(a1), next(g)], TWO);
  expect(n.round).toBe(2);
  expect(n.skipped).toBe(false);
});
