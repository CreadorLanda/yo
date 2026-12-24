import { expect, test } from 'bun:test';
import { flickToThrow } from '../data/bowling/aim';
import {
  beginThrow, BODY_FLOATS, FPS, FRAME_FLOATS, LANE, MAX_AIM_X, MAX_HOOK, MAX_POWER, PIN_SPOTS, restFrame, simulateThrow, type Throw,
} from '../data/bowling/physics';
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

/** Lançamentos variados, sempre os mesmos. */
const many = (n: number): Throw[] => {
  let seed = 9;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: n }, () => ({
    x: (r() * 2 - 1) * MAX_AIM_X, angle: (r() * 2 - 1) * 0.12, power: r() * MAX_POWER, hook: (r() * 2 - 1) * MAX_HOOK,
  }));
};

test('o mesmo lançamento dá sempre o mesmo resultado, com números finitos', () => {
  const a = simulateThrow(ALL, straight);
  expect(simulateThrow(ALL, straight)).toEqual(a);
  expect(a.frames.subarray(0, a.count * FRAME_FLOATS).every(Number.isFinite)).toBe(true);
  expect(restFrame(ALL, 0)).toHaveLength(FRAME_FLOATS);
  // A espera e o primeiro quadro são a mesma coisa: nada salta ao largar.
  expect(Array.from(restFrame(ALL, 0))).toEqual(Array.from(a.frames.subarray(0, FRAME_FLOATS)));
});

test('às fatias, enquanto a bola rola, dá o mesmo que de uma vez', () => {
  const whole = simulateThrow(ALL, straight);
  const roll = beginThrow(ALL, straight);
  let until = 0;
  while (!roll.advance((until += 0.11)));
  expect(roll.result).toEqual(whole);
});

test('um lançamento novo acaba com o que estava a meio', () => {
  const old = beginThrow(ALL, straight);
  old.advance(0.3);
  const whole = simulateThrow(ALL, straight);
  const { count } = old.result;
  expect(old.advance(9)).toBe(true);
  expect(old.result.count).toBe(count);
  expect(simulateThrow(ALL, straight)).toEqual(whole);
});

test('nada sai da sala nem se enterra, e quem ficou de pé não conta', () => {
  for (const input of many(60)) {
    const { frames, count, knocked } = simulateThrow(ALL, input);
    for (let i = 0; i < count * FRAME_FLOATS; i += BODY_FLOATS) {
      expect(Math.abs(frames[i])).toBeLessThan(LANE.wall + 0.3);
      expect(frames[i + 1]).toBeGreaterThan(LANE.pit - 0.15);
      expect(frames[i + 2]).toBeLessThan(LANE.curtain + 0.4);
    }
    const last = (count - 1) * FRAME_FLOATS;
    knocked.forEach((down, i) => {
      const at = last + (i + 1) * BODY_FLOATS;
      const lean = 1 - 2 * (frames[at + 3] ** 2 + frames[at + 5] ** 2);
      expect(down).toBe(!(lean > 0.9 && frames[at + 1] > -0.02 && Math.abs(frames[at]) < LANE.half + 0.04 && frames[at + 2] < LANE.end + 0.04));
    });
  }
});

test('uma bola na caleira não derruba nada', () => {
  const r = simulateThrow(ALL, { ...straight, x: 0.4, angle: 0.08 });
  expect(r).toMatchObject({ gutter: true, hitTime: -1 });
  expect(r.knocked).not.toContain(true);
});

test('só caem pinos que estavam de pé, e o pino sozinho cai quando é atingido', () => {
  PIN_SPOTS.forEach(([x], i) => {
    const only = ALL.map((_, k) => k === i);
    const r = simulateThrow(only, { ...straight, x: Math.max(-0.42, Math.min(0.42, x)) });
    expect(r.knocked).toEqual(only);
    expect(r.hitTime).toBeGreaterThan(0.8);
    expect(r.fallTime).toBeGreaterThan(r.hitTime);
    expect(r.fallTime).toBeLessThanOrEqual(r.count / FPS);
  });
});

test('o strike é difícil: a direito, às cegas, sai pouco, mas sai dos dois lados', () => {
  const xs = Array.from({ length: 61 }, (_, i) => (i - 30) / 75);
  const falls = xs.map((x) => down(ALL, { ...straight, x }));
  const strikes = falls.filter((n) => n === 10).length;
  expect(strikes).toBeGreaterThan(1);
  expect(strikes).toBeLessThan(13);
  // Os pinos caem na mesma: é fechar os dez que custa.
  expect(falls.reduce((a, b) => a + b) / falls.length).toBeGreaterThan(4.5);
  expect(Math.abs(falls.slice(0, 30).reduce((a, b) => a + b) - falls.slice(31).reduce((a, b) => a + b))).toBeLessThan(30);
});

test('o efeito agarra onde o óleo acaba: mais óleo, menos curva', () => {
  const across = (oil: number) => {
    const { frames } = simulateThrow(ALL, { x: 0, angle: 0, power: 0.5, hook: 0.3 }, oil);
    let at = 0;
    while (frames[at + 2] < 7) at += FRAME_FLOATS;
    return Math.abs(frames[at]);
  };
  expect(across(4.4)).toBeLessThan(across(3.4) - 0.02);
  expect(across(3.4)).toBeLessThan(across(2.4) - 0.02);
});

test('as pancadas têm hora, força e sítio, para o som e a vibração', () => {
  const { knocks, hitTime } = simulateThrow(ALL, straight);
  const first = knocks.find((k) => k.kind === 'ball')!;
  expect(first.t).toBeCloseTo(hitTime, 2);
  expect(first.v).toBeGreaterThan(2);
  expect(knocks.filter((k) => k.kind === 'pin').length).toBeGreaterThan(3);
});

test('gesto: toque lento não lança, curva do dedo dá efeito', () => {
  expect(flickToThrow(0, 0, -100, 0, -100)).toBeNull();
  expect(flickToThrow(0, 0, 80, 0, 900)).toBeNull();
  expect(flickToThrow(0, 0, -200, 0, -1500)).toMatchObject({ angle: 0, hook: 0 });
  expect(flickToThrow(0, 10, -200, 700, -1500)!.hook).toBeGreaterThan(0.3);
  expect(flickToThrow(9, 0, -200, 0, -1500)).toMatchObject({ x: MAX_AIM_X });
});

test('gesto: a força nunca encosta ao máximo, para que o erro do dedo conte sempre', () => {
  const power = (v: number) => flickToThrow(0, 0, -200, 0, -v)!.power;
  expect(power(400)).toBeLessThan(0.1);
  expect(power(2000)).toBeGreaterThan(0.6);
  expect(power(4000)).toBeGreaterThan(power(3600) + 0.02);
  expect(power(9000)).toBeLessThan(MAX_POWER);
});
