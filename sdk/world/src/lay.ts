import type { Doings, Thing as ThingFile } from './format.ts';
import type { V3 } from './piece.ts';

/** Where a world that is laid in another one begins, and which way it goes. */
export type Laid = { at: V3; turn: number; flip: boolean };

const cm = (v: number) => Math.round(v * 1000) / 1000 || 0;
const turnOf = (v: number) => cm(((v % 360) + 360) % 360);

/** What it does, seen in a mirror: what goes to one side goes to the other. */
function flipped(does: Doings | undefined): Doings | undefined {
  if (!does) return does;
  const out = { ...does } as Record<string, unknown>;
  for (const k of ['move', 'push', 'opens'] as const) {
    const it = does[k];
    if (it) out[k] = { ...it, by: [-it.by[0] || 0, it.by[1], it.by[2]] };
  }
  if (does.spin && does.spin.around !== 'x') out.spin = { ...does.spin, in: -does.spin.in };
  if (does.swing && does.swing.around !== 'x') out.swing = { ...does.swing, angle: -does.swing.angle };
  return out as Doings;
}

/** Things of a world file, moved to where it is laid. `flip` is the same place in a mirror, left for right. */
export function laid(things: readonly ThingFile[], { at, turn, flip }: Laid): ThingFile[] {
  const a = (turn * Math.PI) / 180;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return things.map((t) => {
    const x = flip ? -t.at[0] : t.at[0];
    const [, y, z] = t.at;
    return {
      ...t,
      at: [cm(at[0] + x * c + z * s), cm(at[1] + y), cm(at[2] - x * s + z * c)],
      turn: turnOf(turn + (flip ? -(t.turn ?? 0) : (t.turn ?? 0))),
      ...(flip && t.tilt ? { tilt: [t.tilt[0], -t.tilt[1] || 0] as [number, number] } : {}),
      ...(flip ? { does: flipped(t.does) } : {}),
    };
  });
}
