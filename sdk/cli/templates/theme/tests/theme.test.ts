import { expect, test } from 'zwo/test';

// O tema é lido como a app o lê. O contraste vai de 1 a 21, e a partir de 4,5 lê-se sem esforço.
// The theme is read as the app reads it. Contrast goes from 1 to 21, and from 4.5 on it is read with no effort.
test('messages can be read, by day and by night', ({ theme }) => {
  for (const side of [theme.light, theme.dark]) {
    expect(side.contrast('textMine', 'bubbleMine')).toBeGreaterThan(4.5);
    expect(side.contrast('textTheirs', 'bubbleTheirs')).toBeGreaterThan(4.5);
    expect(side.contrast('text', 'background')).toBeGreaterThan(4.5);
  }
});

test('night is dark, and day is light', ({ theme }) => {
  expect(theme.light.contrast('background', '#000000')).toBeGreaterThan(10);
  expect(theme.dark.contrast('background', '#FFFFFF')).toBeGreaterThan(10);
});
