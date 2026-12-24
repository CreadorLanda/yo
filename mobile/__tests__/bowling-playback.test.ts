import { expect, test } from 'bun:test';
import { cueAt, directThrow, filmAt, ROLLING, simAt } from '../data/bowling/playback';
import { simulateThrow, type ThrowResult } from '../data/bowling/physics';

const ALL = Array(10).fill(true) as boolean[];
const result = simulateThrow(ALL, { x: 0.05, angle: 0, power: 0.7, hook: 0 });
const missed = simulateThrow(ALL, { x: 0.4, angle: 0.08, power: 0.7, hook: 0 });
const script = directThrow(result, true);

test('a bola rola em tempo real e abranda quando chega aos pinos', () => {
  expect(simAt(0.5, 1.2)).toBe(0.5);
  const step = (t: number) => (simAt(t + 0.01, 1.2) - simAt(t, 1.2)) / 0.01;
  expect(step(1.6)).toBeCloseTo(0.3);
  expect(step(4)).toBeCloseTo(1);
  // Nunca anda para trás nem salta.
  for (let t = 0; t < 5; t += 0.01) {
    expect(step(t)).toBeGreaterThan(0.29);
    expect(step(t)).toBeLessThan(1.01);
  }
});

test('a hora do filme e a da física vão e voltam', () => {
  for (const s of [0.4, 1.19, 1.3, 1.52, 1.6, 2.4, 4]) expect(simAt(filmAt(s, 1.2), 1.2)).toBeCloseTo(s, 4);
});

test('enquanto a conta não acaba, a bola rola e nada mais acontece', () => {
  expect(cueAt(0.9, ROLLING)).toMatchObject({ sim: 0.9, after: -1, replay: -1, shake: 0 });
  expect(ROLLING.total).toBe(Infinity);
});

test('o ecrã só dá o resultado depois de cair o último pino', () => {
  expect(script.showAt).toBeGreaterThanOrEqual(filmAt(result.fallTime, result.hitTime));
  expect(cueAt(script.showAt - 0.01, script).after).toBe(-1);
  expect(cueAt(script.showAt + 0.2, script).after).toBeCloseTo(0.2);
});

test('a repetição volta ao embate; sem repetição, o ecrã fica menos tempo', () => {
  const at = cueAt(script.showAt + 0.01, script).replay;
  expect(at).toBeLessThan(result.hitTime);
  expect(cueAt(script.showAt + 2, script).replay).toBeGreaterThan(result.hitTime);
  const short = directThrow(result, false);
  expect(cueAt(short.showAt + 0.5, short).replay).toBe(-1);
  expect(short.total).toBeLessThan(script.total - 1);
});

test('uma bola na caleira também acaba, sem abrandar', () => {
  const s = directThrow(missed, false);
  expect(cueAt(1, s).sim).toBe(1);
  expect(s.total).toBeGreaterThan(s.showAt);
  expect(s.total).toBeLessThan(missed.count / 120 + 3);
});

test('o abanão só vem com o embate e passa depressa', () => {
  const near = { ...result, hitTime: 1.2 } as ThrowResult;
  const s = directThrow(near, false);
  expect(cueAt(1.1, s).shake).toBe(0);
  expect(Math.max(...Array.from({ length: 30 }, (_, i) => Math.abs(cueAt(1.2 + i / 100, s).shake)))).toBeGreaterThan(0.001);
  expect(Math.abs(cueAt(2.4, s).shake)).toBeLessThan(0.0002);
});

test('a repetição começa devagar e só acaba depois de o último pino cair', () => {
  for (const fallTime of [1.4, 2, 2.9, 4.1]) {
    const script = directThrow({ hitTime: 1, fallTime, gutterTime: -1, count: 600 }, true);
    expect(cueAt(script.showAt + 0.5, script).rate).toBeCloseTo(0.3);
    expect(cueAt(script.total - 0.01, script).replay, `cai aos ${fallTime}`).toBeGreaterThan(fallTime);
    let last = -1;
    for (let t = script.showAt; t < script.total; t += 0.05) {
      const { replay } = cueAt(t, script);
      expect(replay).toBeGreaterThan(last);
      last = replay;
    }
  }
});
