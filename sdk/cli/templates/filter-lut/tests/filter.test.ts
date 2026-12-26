import { expect, test } from 'zwo/test';

// O filtro é desenhado como num telemóvel, sobre uma das fotografias do Studio, e cada ponto tem uma cor.
// The filter is drawn as on a phone, over one of the pictures of the Studio, and each point has a colour.
test('the more strength, the more it changes the picture', async ({ filter }) => {
  const plain = await filter.plain();
  const [none, half, all] = await Promise.all([0, 0.5, 1].map((strength) => filter.draw({ strength })));
  expect(none.differs(plain)).toBeLessThan(0.01);
  expect(half.differs(plain)).toBeGreaterThan(0.01);
  expect(all.differs(plain)).toBeGreaterThan(half.differs(plain));
});

test('grey does not turn into a loud colour', async ({ filter }) => {
  const { r, g, b } = (await filter.draw({ strength: 1 }, { picture: '#808080' })).average();
  expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThan(80);
});
