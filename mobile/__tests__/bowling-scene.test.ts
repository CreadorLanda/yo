import { expect, mock, test } from 'bun:test';
import CanvasKitInit from 'canvaskit-wasm';

mock.module('react-native', () => ({ Platform: { select: (o: Record<string, unknown>) => o.default, OS: 'android' } }));
const { LANE_SKSL } = await import('../data/bowling/lane-sksl');
const { ballColors, CLOTHS, isCloth, paintOf, sceneColors } = await import('../data/bowling/paint');
const { BODY_FLOATS, FRAME_FLOATS, MAX_AIM_X, restFrame, simulateThrow } = await import('../data/bowling/physics');
const { directThrow, ROLLING } = await import('../data/bowling/playback');
const { ballOnScreen, rackDots, restShot, sampleFrame, sceneUniforms, throwShot, viewAt, walkAt, whirlAt } = await import('../data/bowling/scene');
const { contrast, over } = await import('../data/color-math');
const { tableColors } = await import('../data/play-theme');
const { DEFAULT_LAYOUT } = await import('../data/theme-model');
const { packTokens, THEME_PACKS } = await import('../data/theme-packs');

const ALL = Array(10).fill(true) as boolean[];
const { frames, count, hitTime } = simulateThrow(ALL, { x: 0.1, angle: 0, power: 0.6, hook: 0.4 });
const script = directThrow({ hitTime, fallTime: hitTime + 0.4, gutterTime: -1, count }, true);

const THEMES = THEME_PACKS.flatMap((p) =>
  ([['light', false], ['dark', false], ['dark', true]] as const).map(([side, black]) => ({
    name: `${p.id} ${side}${black ? ' preto' : ''}`,
    c: tableColors(packTokens(p, side, black), { ...DEFAULT_LAYOUT, ...p.layout }, side === 'dark'),
  })),
);

// Um erro de SkSL só apareceria no telemóvel, com o ecrã vazio.
test('o shader compila e recebe todos os uniforms com o tamanho certo', async () => {
  const kit = await CanvasKitInit();
  let error = '';
  const effect = kit.RuntimeEffect.Make(LANE_SKSL, (e: string) => { error = e; });
  expect(error).toBe('');
  const shots = [
    restShot(restFrame(ALL, 0), 0.1, 0.2, false),
    throwShot(hitTime + 0.3, frames, count, script, false, false),
    throwShot(script.showAt + 1, frames, count, script, true, false),
  ];
  for (const shot of shots) {
    const uniforms = { ...paintOf(THEMES[0].c, 'theme'), u_dot: rackDots(ALL), ...sceneUniforms(shot, 360, 760, 2, 3.4) } as Record<string, number | number[]>;
    for (let i = 0; i < effect!.getUniformCount(); i++) {
      const { columns, rows } = effect!.getUniform(i);
      const value = [uniforms[effect!.getUniformName(i)]].flat();
      expect(value, effect!.getUniformName(i)).toHaveLength(columns * rows);
      expect(value.every(Number.isFinite)).toBe(true);
    }
    expect(Object.keys(uniforms)).toHaveLength(effect!.getUniformCount());
  }
});

test('em todos os temas, os pinos e a linha da mira veem-se, e a pista separa-se do fundo', () => {
  expect(THEMES).toHaveLength(60);
  const short: string[] = [];
  for (const { name, c } of THEMES) {
    const { room, lane, line, deep, high } = sceneColors(c);
    const got: [string, number, number][] = [
      ['pinos no painel', Math.min(contrast('#FFFFFF', deep), contrast('#FFFFFF', high)), 3],
      ['mira na pista', contrast(line, lane), 2.35],
      ['pista no fundo', contrast(lane, room), 1.05],
      ['título', contrast(c.text, over(c.sheet, c.ground)), 4.4],
    ];
    for (const [what, is, min] of got) if (is < min) short.push(`${name}: ${what} ${is.toFixed(2)} < ${min}`);
  }
  expect(short).toEqual([]);
});

test('a bola veste a cor do tema, ou o pano que a pessoa escolheu', () => {
  const [a, b] = [THEMES[0].c, THEMES.find((x) => x.name.startsWith('luanda-sunset'))!.c];
  expect(ballColors(a, 'theme')[0]).toBe(a.main);
  expect(ballColors(b, 'theme')[0]).not.toBe(ballColors(a, 'theme')[0]);
  expect(ballColors(b, 'kente')).toEqual(ballColors(a, 'kente'));
  for (const cloth of CLOTHS) {
    const [, band, one] = ballColors(a, cloth);
    expect(contrast(band, one), cloth).toBeGreaterThan(2.5);
    expect(isCloth(cloth)).toBe(true);
  }
  // O que ficou guardado de uma versão que tinha outros panos.
  expect(isCloth('ndop')).toBe(false);
});

test('a reprodução passa pelos quadros gravados e não sai do fim', () => {
  expect(sampleFrame(frames, count, 0)[2]).toBeCloseTo(0);
  expect(sampleFrame(frames, count, 10.5)[2]).toBeCloseTo((frames[10 * FRAME_FLOATS + 2] + frames[11 * FRAME_FLOATS + 2]) / 2);
  expect(sampleFrame(frames, count, count + 50)).toEqual(sampleFrame(frames, count, count - 1));
  // À espera há um quadro só.
  expect(sampleFrame(restFrame(ALL, 0.2), 1, 0)[0]).toBeCloseTo(0.2);
});

test('enquanto a jogada ainda está a ser calculada, vê-se o último quadro que há', () => {
  const few = frames.slice(0, 20 * FRAME_FLOATS);
  const { frame } = throwShot(3, few, 20, ROLLING, false, false);
  expect(frame).toEqual(sampleFrame(frames, count, 19));
});

test('a bola a rolar deixa rasto, a parada não', () => {
  expect(whirlAt(restFrame(ALL, 0), 1, 0, 1)).toEqual([0, 0, 0]);
  const [x] = whirlAt(frames, count, 60, 1);
  // A rolar em frente: roda à volta do eixo que atravessa a pista.
  expect(x).toBeGreaterThan(0.2);
  expect(whirlAt(frames, count, 60, 0.5)[0]).toBeCloseTo(x / 2, 5);
});

test('a câmara segue a bola até aos pinos, sem nunca recuar', () => {
  expect(walkAt(0, false)).toBe(0);
  let last = 0;
  for (let z = 0.2; z < 7.5; z += 0.2) {
    expect(walkAt(z, false)).toBeGreaterThanOrEqual(last);
    last = walkAt(z, false);
  }
  expect(walkAt(9, true)).toBe(1);
});

test('na nova vez, os pinos descem e a câmara volta para trás da linha', () => {
  const at = (t: number) => restShot(restFrame(ALL, 0), 0.2, t, false);
  const pinY = (t: number) => at(t).frame[BODY_FLOATS + 1];
  expect(pinY(0)).toBeGreaterThan(pinY(0.4));
  expect(pinY(1.3)).toBeCloseTo(restFrame(ALL, 0)[BODY_FLOATS + 1]);
  expect(at(0).view.z).toBeGreaterThan(at(1.3).view.z);
  expect(at(1.3).view).toEqual(viewAt(0, 0.2, 0));
  // Os pinos que já caíram não voltam a aparecer.
  const one = ALL.map((_, i) => i === 3);
  expect(restShot(restFrame(one, 0), 0, 0, false).frame[BODY_FLOATS + 1]).toBeLessThan(-2);
});

test('o painel diz que pinos estão de pé', () => {
  const lit = rackDots(ALL.map((_, i) => i !== 4)).filter((_, i) => i % 3 === 2);
  expect(lit.filter((v) => v === 1)).toHaveLength(9);
  expect(lit[4]).toBeLessThan(0.5);
});

test('a bola à espera cabe no ecrã, em qualquer telemóvel e em qualquer sítio da pista', () => {
  for (const [w, h] of [[320, 568], [360, 640], [390, 844], [412, 915], [360, 840]]) {
    for (const x of [-MAX_AIM_X, -0.2, 0, 0.3, MAX_AIM_X]) {
      const ball = ballOnScreen(x, w, h);
      expect(Math.min(ball.x, w - ball.x)).toBeGreaterThan(ball.r * 0.8);
      expect(ball.y + ball.r).toBeLessThan(h * 0.9);
    }
  }
});

test('quem pediu menos movimento: a câmara não sai do sítio nem abana, mas a bola rola', () => {
  const shot = (t: number, still: boolean) => throwShot(t, frames, count, script, true, still);
  for (const t of [0.1, 0.8, hitTime + 0.03, hitTime + 0.5, script.showAt + 1]) {
    expect(shot(t, true).view).toEqual(viewAt(0, shot(t, true).frame[0], 0));
    expect(shot(t, true).frame).toEqual(shot(t, false).frame);
  }
  expect(shot(0.8, false).view.z).toBeGreaterThan(1);
  expect(restShot(restFrame(ALL, 0), 0, 0, true).view).toEqual(viewAt(0, 0, 0));
});
