/** The rules, which know nothing of the screen. That makes them easy to test. */
export type Roll = { sides: number; faces: number[] };

export const DICE_MOST = 8;
export const SIDES_MOST = 100;

/** `2d6` is two dice of six sides. `d20` is one of twenty, and nothing at all is one of six. */
export function read(text: string): { count: number; sides: number } | null {
  const words = text.trim().toLowerCase();
  if (!words) return { count: 1, sides: 6 };
  const m = /^(\d{1,2})?d(\d{1,3})$/.exec(words);
  if (!m) return null;
  const [count, sides] = [Number(m[1] ?? 1), Number(m[2])];
  return count >= 1 && count <= DICE_MOST && sides >= 2 && sides <= SIDES_MOST ? { count, sides } : null;
}

export const roll = ({ count, sides }: { count: number; sides: number }, random: () => number): Roll => ({
  sides,
  faces: Array.from({ length: count }, () => 1 + Math.floor(random() * sides)),
});

export const total = (r: Roll): number => r.faces.reduce((a, b) => a + b, 0);
