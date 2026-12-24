import { expect, test } from 'bun:test';
import {
  dropEvent, extractMatchEvents, fromMask, laneOil, parseMatchEvent, playBalls, replayMatch, rollsBefore,
  roundThrow, toMask, turnEvent, type Ball, type MatchEvent,
} from '../data/bowling/match';
import { simulateThrow } from '../data/bowling/physics';
import { isHiddenGameEvent, parseGamePayload } from '../data/game';

const ball = (down: number): Ball => ({ x: 0, angle: 0, power: 0.5, hook: 0, down });
const STRIKE = 0b1111111111;
const g = { gameId: 'g1' };
const lobby = (ids: string[], seats = 6): MatchEvent[] => [
  { ...g, playerId: ids[0], action: 'start', seats },
  ...ids.slice(1).map((playerId): MatchEvent => ({ ...g, playerId, action: 'join' })),
];
const begin = (ids: string[]): MatchEvent => ({
  ...g, playerId: ids[0], action: 'begin', board: { playerIds: ids, rolls: ids.map(() => []), out: [] },
});

/** Joga até ao fim ou até `turns` jogadas, com as bolas que `pick` der. */
function play(events: MatchEvent[], pick: (id: string, turn: number) => Ball[], turns = 999) {
  let s = replayMatch(events);
  while (s.phase === 'playing' && s.turn < turns) {
    events.push(turnEvent(s, s.currentId!, pick(s.currentId!, s.turn)));
    const next = replayMatch(events);
    expect(next.turn).toBe(s.turn + 1);
    s = next;
  }
  return s;
}
const gutter = [ball(0), ball(0)];

test('quatro jogadores: jogam por ordem, dez jogadas cada, e ganha a maior pontuação', () => {
  const ids = ['d', 'b', 'c', 'a'];
  const events = [...lobby(ids), begin(ids)];
  const order: string[] = [];
  const s = play(events, (id) => { order.push(id); return id === 'c' ? [ball(3), ball(4)] : gutter; });
  expect(order.slice(0, 5)).toEqual(['d', 'b', 'c', 'a', 'd']);
  expect(order).toHaveLength(40);
  expect(s).toMatchObject({ phase: 'ended', winnerIds: ['c'] });
});

test('não começa com um só jogador; começa sozinho quando a mesa enche; nunca passa de seis', () => {
  expect(replayMatch([...lobby(['a']), begin(['a', 'x'])]).phase).toBe('lobby');
  expect(replayMatch(lobby(['a', 'b'], 2))).toMatchObject({ phase: 'playing', currentId: 'a' });
  const eight = replayMatch(lobby(['a', 'b', 'c', 'd', 'e', 'f', 'h', 'i']));
  expect(eight.playerIds).toHaveLength(6);
  expect(eight.phase).toBe('playing');
});

test('fora da vez, repetida, incompleta ou com pinos impossíveis: ignorada', () => {
  const ids = ['a', 'b', 'c'];
  const base = [...lobby(ids), begin(ids)];
  const s = replayMatch(base);
  const good = turnEvent(s, 'a', gutter);
  expect(replayMatch([...base, turnEvent(s, 'b', gutter)]).turn).toBe(0);
  expect(replayMatch([...base, good, good]).turn).toBe(1);
  expect(replayMatch([...base, turnEvent(s, 'a', [ball(1)])]).turn).toBe(0);
  expect(replayMatch([...base, turnEvent(s, 'a', [ball(1), ball(1)])]).turn).toBe(0);
  expect(replayMatch([...base, turnEvent(s, 'a', [ball(STRIKE), ball(1)])]).turn).toBe(0);
});

test('décima jogada com strikes leva três bolas; empate dá vários vencedores', () => {
  const ids = ['a', 'b'];
  const s = play([...lobby(ids, 2)], (_, turn) => Array(turn >= 18 ? 3 : 1).fill(ball(STRIKE)));
  expect(s.rolls.map((r) => r.length)).toEqual([12, 12]);
  expect(s.winnerIds).toEqual(['a', 'b']);
});

test('sem o início carregado, a partida continua a partir de qualquer jogada', () => {
  const ids = ['a', 'b', 'c', 'd'];
  const events = [...lobby(ids), begin(ids)];
  const full = play(events, () => [ball(5), ball(2)], 13);
  const late = replayMatch(events.slice(-3));
  expect(late).toMatchObject({ turn: full.turn, currentId: full.currentId, rolls: full.rolls, playerIds: ids });
  expect(late.turns).toHaveLength(3);
  // Uma jogada apagada a meio não encrava a partida.
  expect(replayMatch(events.filter((_, i) => i !== 8))).toMatchObject({ turn: full.turn, rolls: full.rolls });
});

test('sair ou ser retirado deixa os outros continuar; com um só, acaba', () => {
  const ids = ['a', 'b', 'c'];
  const events: MatchEvent[] = [...lobby(ids), begin(ids)];
  let s = replayMatch(events);
  expect(replayMatch([...events, { ...g, playerId: 'c', action: 'leave' }])).toMatchObject({ phase: 'playing', currentId: 'a' });
  events.push(dropEvent(s, 'b')!);
  s = replayMatch(events);
  expect(s).toMatchObject({ out: ['a'], currentId: 'b', phase: 'playing' });
  expect(replayMatch([...events, dropEvent(s, 'a')!]).out).toEqual(['a']);
  events.push({ ...g, playerId: 'c', action: 'leave' });
  expect(replayMatch(events)).toMatchObject({ phase: 'ended', winnerIds: ['b'] });
});

test('uma partida nova substitui a anterior, e as jogadas atrasadas da antiga não a ressuscitam', () => {
  const old = lobby(['a', 'b'], 2);
  const late = turnEvent(replayMatch(old), 'a', gutter);
  const s = replayMatch([...old, { gameId: 'g2', playerId: 'b', action: 'start', seats: 2 }, late]);
  expect(s).toMatchObject({ gameId: 'g2', phase: 'lobby', playerIds: ['b'] });
});

test('o quadro mostrado não revela a jogada que ainda vai passar no ecrã', () => {
  const s = play(lobby(['a', 'b'], 2), () => [ball(1), ball(2)], 3);
  expect(rollsBefore(s, 2)).toEqual([[1, 1], [1, 1]]);
  expect(rollsBefore(s, 3)).toEqual(s.rolls);
});

test('das mensagens: só conta quem enviou, e nunca uma que falhou', () => {
  const msg = (match: MatchEvent, over = {}) => ({
    fromMe: false, senderId: match.playerId, attachment: { kind: 'game', game: 'bowling', match }, ...over,
  });
  const [start, join] = lobby(['a', 'b']);
  expect(extractMatchEvents([msg(start), msg(join, { fromMe: true, senderId: undefined })], 'b')).toEqual([start, join]);
  expect(extractMatchEvents([msg(start, { senderId: 'x' }), msg(join, { fromMe: true, status: 'failed' })], 'b')).toEqual([]);
});

test('conteúdo estranho é recusado', () => {
  const s = replayMatch(lobby(['a', 'b'], 2));
  const ok = turnEvent(s, 'a', gutter) as Record<string, unknown>;
  expect(parseMatchEvent(JSON.parse(JSON.stringify(ok)))).toEqual(ok as never);
  for (const bad of [
    null, 'x', { ...ok, balls: [{ down: -1 }] }, { ...ok, balls: [ball(5000)] }, { ...ok, board: {} },
    { ...ok, turn: 1.5 }, { ...ok, board: { playerIds: ['a', 'a'], rolls: [[], []], out: [] } },
    { ...g, playerId: 'a', action: 'start', seats: 99 }, { ...ok, action: 'x' },
  ]) expect(parseMatchEvent(bad)).toBeNull();
});

test('uma jogada real passa pela mensagem e repete-se igual', () => {
  const input = roundThrow({ x: 0.123456, angle: -0.0123456, power: 0.61234567, hook: 0.2 });
  const first = simulateThrow(fromMask(STRIKE), input);
  const wire = JSON.parse(JSON.stringify({ ...input, down: toMask(first.knocked) })) as Ball;
  expect(simulateThrow(fromMask(STRIKE), wire)).toEqual(first);
  expect(playBalls([], [wire])!.standing).toBe(first.knocked.every(Boolean) ? STRIKE : STRIKE & ~wire.down);
});

test('na conversa só o convite aparece, e o outro jogo não lê estas mensagens', () => {
  const a = { kind: 'game', game: 'bowling', action: 'turn' };
  expect(isHiddenGameEvent(a)).toBe(true);
  expect(isHiddenGameEvent({ ...a, action: 'start' })).toBe(false);
  expect(parseGamePayload({ ...a, action: 'start', seed: 's', maxRounds: 5 })).toBeNull();
});

test('uma bola cabe na mensagem até ao limite do dedo, e nem mais um pouco', () => {
  const s = replayMatch([...lobby(['a', 'b']), begin(['a', 'b'])]);
  const parse = (b: Partial<Ball>) => parseMatchEvent(turnEvent(s, 'a', [{ ...ball(1), ...b }, ball(2)]));
  expect(parse({ x: -0.42, angle: 0.2, power: 1.25, hook: -1.6 })).not.toBeNull();
  for (const b of [{ x: 0.5 }, { angle: 0.3 }, { power: 1.4 }, { power: -0.1 }, { hook: 1.7 }, { hook: NaN }]) expect(parse(b)).toBeNull();
});

test('o óleo da pista é o mesmo para todos, muda de partida para partida e seca aos poucos', () => {
  expect(laneOil('partida', 3)).toBe(laneOil('partida', 3));
  const starts = Array.from({ length: 40 }, (_, i) => laneOil(`p${i}`, 0));
  expect(Math.max(...starts) - Math.min(...starts)).toBeGreaterThan(0.6);
  for (const oil of starts) {
    expect(oil).toBeGreaterThan(3);
    expect(oil).toBeLessThan(4.2);
  }
  expect(laneOil('partida', 9)).toBeLessThan(laneOil('partida', 0) - 0.3);
  expect(laneOil('partida', 9)).toBeGreaterThan(2.3);
});

test('quem não está à mesa não reescreve a partida', () => {
  const base = lobby(['a', 'b'], 2);
  const s = replayMatch(base);
  const board = { playerIds: ['a', 'b'], rolls: [Array(20).fill(4), Array(20).fill(3)], out: [] };
  for (const forged of [
    { action: 'drop', gameId: s.gameId, playerId: 'z', turn: 20, target: 'a', board },
    { action: 'turn', gameId: s.gameId, playerId: 'z', turn: 20, balls: [ball(0)], board },
    // Nor does somebody who is, with other people at it.
    { action: 'drop', gameId: s.gameId, playerId: 'b', turn: 20, target: 'z', board: { ...board, playerIds: ['z', 'b'] } },
  ] as MatchEvent[])
    expect(replayMatch([...base, forged])).toEqual(s);
});
