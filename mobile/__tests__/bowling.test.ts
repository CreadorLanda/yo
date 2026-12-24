import { expect, test } from 'bun:test';
import { flickToThrow } from '../data/bowling/aim';
import { FRAME_FLOATS, MAX_AIM_X, PIN_SPOTS, simulateThrow, writeRest, type Throw } from '../data/bowling/physics';
import { viewGame } from '../data/bowling/score';

const ALL = Array(10).fill(true) as boolean[];
const straight: Throw = { x: 0, angle: 0, power: 0.6, hook: 0 };
const down = (standing: boolean[], t: Throw) => simulateThrow(standing, t).knocked.filter(Boolean).length;

test('pontuação: jogo perfeito, tudo spares e jogo aberto', () => {
  expect(viewGame(Array(12).fill(10))).toMatchObject({ score: 300, done: true, strikes: 12 });
  expect(viewGame(Array(21).fill(5))).toMatchObject({ score: 150, done: true });
  expect(viewGame(Array(20).fill(4))).toMatchObject({ score: 80, done: true });
});

test('pontuação: o total espera pelo bónus', () => {
  const v = viewGame([10, 3]);
  expect(v.frames[0]).toEqual({ marks: ['X'], total: null });
  expect(v.current).toBe(1);
  expect(v.rerack).toBe(false);
  const w = viewGame([10, 3, 4]);
  expect(w.frames.slice(0, 2).map((f) => f.total)).toEqual([17, 24]);
  expect(w.rerack).toBe(true);
  expect(w.frames).toHaveLength(10);
});

test('décima jogada: bolas extra, marcas e pinos repostos', () => {
  const nine = Array(18).fill(0) as number[];
  expect(viewGame([...nine, 10])).toMatchObject({ done: false, rerack: true, current: 9 });
  expect(viewGame([...nine, 10, 4])).toMatchObject({ done: false, rerack: false });
  expect(viewGame([...nine, 10, 4, 6]).frames[9]).toEqual({ marks: ['X', '4', '/'], total: 20 });
  expect(viewGame([...nine, 10, 10])).toMatchObject({ done: false, rerack: true });
  expect(viewGame([...nine, 7, 3])).toMatchObject({ done: false, rerack: true });
  expect(viewGame([...nine, 7, 3, 10]).frames[9].marks).toEqual(['7', '/', 'X']);
  expect(viewGame([...nine, 7, 2])).toMatchObject({ done: true, score: 9 });
});

test('o mesmo lançamento dá sempre o mesmo resultado, com números finitos', () => {
  const a = simulateThrow(ALL, straight);
  expect(simulateThrow(ALL, straight)).toEqual(a);
  expect(a.frames).toHaveLength(a.count * FRAME_FLOATS);
  expect(a.frames.every(Number.isFinite)).toBe(true);
  expect(writeRest(ALL, 0)).toHaveLength(FRAME_FLOATS);
});

test('uma bola na caleira não derruba nada', () => {
  const r = simulateThrow(ALL, { ...straight, x: 0.4, angle: 0.08 });
  expect(r.gutter).toBe(true);
  expect(r.knocked).not.toContain(true);
});

test('só caem pinos que estavam de pé, e o pino sozinho cai quando é atingido', () => {
  PIN_SPOTS.forEach(([x], i) => {
    const only = ALL.map((_, k) => k === i);
    const r = simulateThrow(only, { ...straight, x: Math.max(-0.42, Math.min(0.42, x)) });
    expect(r.knocked).toEqual(only);
  });
});

test('strike é possível dos dois lados mas não garantido', () => {
  const xs = Array.from({ length: 41 }, (_, i) => (i - 20) / 50);
  const falls = xs.map((x) => down(ALL, { ...straight, x }));
  expect(falls.filter((n) => n === 10).length).toBeGreaterThan(2);
  expect(falls.filter((n) => n === 10).length).toBeLessThan(25);
  // Espelhado, o resultado é o mesmo (só muda a ordem em que os pinos são tratados).
  expect(Math.abs(falls.slice(0, 20).reduce((a, b) => a + b) - falls.slice(21).reduce((a, b) => a + b))).toBeLessThan(20);
});

test('gesto: toque lento não lança, curva do dedo dá efeito', () => {
  expect(flickToThrow(0, 0, -100, 0, -100)).toBeNull();
  expect(flickToThrow(0, 0, 80, 0, 900)).toBeNull();
  expect(flickToThrow(0, 0, -200, 0, -1500)).toMatchObject({ angle: 0, hook: 0 });
  expect(flickToThrow(0, 10, -200, 700, -1500)!.hook).toBeGreaterThan(0.3);
  expect(flickToThrow(9, 0, -200, 0, -9999)).toMatchObject({ x: MAX_AIM_X, power: 1 });
});
