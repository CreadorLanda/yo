import type { V3 } from '@zwosocial/world';
import baloico from '../stretches/baloico.world.json';
import folhas from '../stretches/folhas.world.json';
import musgo from '../stretches/musgo.world.json';
import nenufares from '../stretches/nenufares.world.json';
import pendulos from '../stretches/pendulos.world.json';
import ponte from '../stretches/ponte.world.json';
import raizes from '../stretches/raizes.world.json';
import rajadas from '../stretches/rajadas.world.json';
import roda from '../stretches/roda.world.json';
import troncos from '../stretches/troncos.world.json';
import { ledge, LEDGE, STRETCHES } from './ledges';

/** The stretches, from the easiest to the hardest. */
export const KINDS = [
  [raizes, ponte, folhas, musgo],
  [troncos, baloico, rajadas],
  [pendulos, nenufares, roda],
] as const;
export type Stretch = { file: unknown; name: string; flip: boolean };

/** Numbers out of a number: the same ones on every phone. */
function luck(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** How many stretches of each kind there are on a way: one to warm up, and half of it is of the hardest. */
const MANY = [1, 2, 3];

/** The way up of a number: never the same stretch twice, and each of them maybe in a mirror. */
export function wayOf(seed: number): Stretch[] {
  const next = luck(seed);
  return KINDS.flatMap((kind, k) => {
    const left = [...kind];
    return Array.from({ length: MANY[k] }, () => {
      const [file] = left.splice(Math.floor(next() * left.length), 1);
      return { file, name: file.name, flip: next() < 0.5 };
    });
  });
}

/** Where a stretch is laid, and which way it goes. */
export function place(k: number): { at: V3; turn: number } {
  const [a, b] = [ledge(k), ledge(k + 1)];
  const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
  const far = Math.hypot(dx, dz);
  return { at: [a[0] + (dx / far) * LEDGE, a[1], a[2] + (dz / far) * LEDGE], turn: (Math.atan2(dx, dz) * 180) / Math.PI };
}

/** Which ledge somebody stands on, or -1. */
export function ledgeAt([x, y, z]: V3): number {
  for (let k = 0; k <= STRETCHES; k++) {
    const [lx, ly, lz] = ledge(k);
    if (Math.abs(y - ly) < 0.7 && Math.hypot(x - lx, z - lz) < LEDGE + 0.5) return k;
  }
  return -1;
}
