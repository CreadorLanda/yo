import { expect, test } from 'bun:test';
import CanvasKitInit from 'canvaskit-wasm';
import { simulateThrow } from '../data/bowling/physics';
import { BOWLING_SKSL, sampleFrame, sceneUniforms } from '../data/bowling/scene';

const ALL = Array(10).fill(true) as boolean[];
const { frames, count } = simulateThrow(ALL, { x: 0.1, angle: 0, power: 0.6, hook: 0 });

const rgb = [0, 0, 0];
const colors = { u_cloth: 0, u_c0: rgb, u_c1: rgb, u_c2: rgb, u_c3: rgb, u_wood: rgb, u_white: rgb, u_dark: rgb };

// Um erro de SkSL só apareceria no telemóvel, com o ecrã vazio.
test('o shader compila e recebe todos os uniforms com o tamanho certo', async () => {
  const kit = await CanvasKitInit();
  let error = '';
  const effect = kit.RuntimeEffect.Make(BOWLING_SKSL, (e: string) => { error = e; });
  expect(error).toBe('');
  const uniforms = sceneUniforms(frames, 360, 760, colors, 1, 1) as Record<string, number | number[]>;
  for (let i = 0; i < effect!.getUniformCount(); i++) {
    const { columns, rows } = effect!.getUniform(i);
    const value = [uniforms[effect!.getUniformName(i)]].flat();
    expect(value).toHaveLength(columns * rows);
    expect(value.every(Number.isFinite)).toBe(true);
  }
});

test('a reprodução passa pelos frames gravados e não sai do fim', () => {
  expect(sampleFrame(frames, 0)[2]).toBeCloseTo(0);
  expect(sampleFrame(frames, 10.5)[2]).toBeCloseTo((sampleFrame(frames, 10)[2] + sampleFrame(frames, 11)[2]) / 2);
  expect(sampleFrame(frames, count + 50)).toEqual(sampleFrame(frames, count - 1));
});
