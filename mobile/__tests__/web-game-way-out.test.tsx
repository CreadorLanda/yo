import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

// Held on its side, the strip of the app is where the left thumb drives (Leba): a game closed by itself in the middle of a race.
const stage = readFileSync(new URL('../components/web-games/stage.tsx', import.meta.url), 'utf8');

describe('the way out of a game that is played lying down', () => {
  test('cannot be pulled', () => expect(stage).toMatch(/Gesture\.Pan\(\)\s*\.enabled\(!lying\)/));
  test('is touched twice', () => expect(stage).toContain('onPress={lying && !sure ? () => setSure(true) : onClose}'));
  test('and only there', () => expect(stage).toContain('lying={game.landscape}'));
});
