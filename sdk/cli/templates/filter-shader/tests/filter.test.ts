import { expect, test } from 'zwo/test';

// O filtro é desenhado como num telemóvel. O dedo vai de 0 a 1, da esquerda para a direita e de cima para baixo.
// The filter is drawn as on a phone. The finger goes from 0 to 1, from left to right and from top to bottom.
test('with no strength the picture is as it was', async ({ filter }) => {
  expect((await filter.draw({ strength: 0 })).differs(await filter.plain())).toBeLessThan(0.01);
  expect((await filter.draw({ strength: 1 })).differs(await filter.plain())).toBeGreaterThan(0.01);
});

test('the lights follow the finger', async ({ filter }) => {
  const [left, right] = [await filter.draw({ strength: 1 }, { touch: [0.1, 0.5] }), await filter.draw({ strength: 1 }, { touch: [0.9, 0.5] })];
  expect(left.differs(right)).toBeGreaterThan(0.001);
});
