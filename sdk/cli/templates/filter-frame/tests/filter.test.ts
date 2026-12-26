import { expect, test } from 'zwo/test';

// Sobre uma cor só, vê-se bem o que é do filtro e o que é da fotografia.
// Over one colour alone, it is easy to see what comes from the filter and what comes from the picture.
test('the band is above and below, and the middle is of the picture', async ({ filter }) => {
  const how = { picture: '#808080', size: [180, 320] } as const;
  const [plain, drawn] = [await filter.plain(how), await filter.draw({ strength: 0, high: 0.16 }, how)];
  for (const y of [0, '94%'] as const) expect(drawn.average([0, y, '100%', '5%']).hex).not.toBe(plain.average().hex);
  expect(Math.abs(drawn.at('50%', '50%').r - plain.at('50%', '50%').r)).toBeLessThan(4);
});

test('the larger the band, the more of the picture it takes', async ({ filter }) => {
  const plain = await filter.plain();
  const [thin, thick] = [await filter.draw({ strength: 0, high: 0.05 }), await filter.draw({ strength: 0, high: 0.16 })];
  expect(thick.differs(plain)).toBeGreaterThan(thin.differs(plain));
});
