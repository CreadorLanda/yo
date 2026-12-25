import { describe, expect, test } from 'bun:test';

import { liftOf, restOf, settleAt } from '../components/chat/dock-motion';

/** The panel that takes the keyboard's place: how high the conversation stands, and where the panel stops. */
describe('how high the conversation stands', () => {
  test('one gives way to the other without it moving', () => {
    // The panel is there, whole, before the keyboard has begun to leave.
    for (const keyboard of [300, 210, 90, 0]) expect(liftOf(keyboard, 300)).toBe(300);
    // And it stays until the keyboard has come all the way back.
    for (const keyboard of [0, 90, 210, 300]) expect(liftOf(keyboard, 300)).toBe(300);
  });

  test('a keyboard taller than the panel takes it the rest of the way', () => {
    expect(liftOf(340, 300)).toBe(340);
  });
});

describe('how tall the panel is', () => {
  test('as tall as the keyboard it takes the place of', () => {
    expect(restOf(291, 800)).toBe(291);
  });

  test('before there was a keyboard to measure, a fair guess', () => {
    const guess = restOf(0, 800);
    expect(guess).toBeGreaterThan(260);
    expect(guess).toBeLessThan(400);
  });

  test('a keyboard plugged in, or a strip of suggestions, is not a size for a panel', () => {
    expect(restOf(48, 800)).toBe(restOf(0, 800));
  });

  test('and it always leaves something of the conversation', () => {
    expect(restOf(700, 800)).toBeLessThanOrEqual(480);
    expect(restOf(0, 360)).toBeLessThanOrEqual(216);
  });
});

describe('let go of by the finger', () => {
  const at = (y: number, velocity: number, tall = 300) => settleAt({ at: y, velocity, rest: 300, tall });

  test('more than halfway down, or thrown down, it goes', () => {
    expect(at(120, 0)).toBe(0);
    expect(at(280, 1200)).toBe(0);
  });

  test('a little way down it comes back', () => {
    expect(at(230, 0)).toBe(300);
    expect(at(120, -900)).toBe(300);
  });

  test('one that can grow is taken up, and comes down in two steps', () => {
    expect(at(480, 0, 560)).toBe(560);
    expect(at(340, -900, 560)).toBe(560);
    expect(at(340, 0, 560)).toBe(300);
    expect(at(500, 900, 560)).toBe(300);
    expect(at(180, 1800, 560)).toBe(0);
  });
});
