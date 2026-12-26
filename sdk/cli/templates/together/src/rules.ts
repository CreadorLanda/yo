import type { Player, Room } from '@zwosocial/games';

/** The yard, in units of its own, the same for everybody whatever their phone. */
export const YARD = { w: 320, h: 430 };
export const BODY = 16;
const SPEED = 125;

export type At = [x: number, y: number];
/** Somebody in the yard: a player, or the shadow that runs with whoever is alone. */
export type Runner = { id: string; name: string; color: string; at: At; out: boolean; player?: Player };
/** What everybody has to agree on. It is in the room, under `round` and `hot`. */
export type Round = {
  n: number;
  /** When the potato is lit, on the clock of the room. */ lit: number;
  out: string[];
  won?: string;
};
export type Hot = { id: string; since: number };

export const SHADOW = 'shadow';

/** Four posts, in other places each round. The room deals the same chance to every phone, so nobody has to send them. */
export function posts(room: Room, n: number): At[] {
  return [0, 1, 2, 3].map((i) => [
    YARD.w * ((i % 2) * 0.5 + 0.13 + room.random(`post ${n} ${i} across`) * 0.24),
    YARD.h * ((i >> 1) * 0.36 + 0.24 + room.random(`post ${n} ${i} down`) * 0.16),
  ]);
}
export const POST = 21;

/** How long this potato burns, in ms. Everybody knows it, and nobody is told. */
export const fuse = (room: Room, { n, out }: Round) => 7000 + room.random(`fuse ${n} ${out.length}`) * 7000;

/** Where each seat begins: around the middle. */
export function start(seat: number, seats: number): At {
  const turn = (seat / seats) * Math.PI * 2 - Math.PI / 2;
  return [YARD.w / 2 + Math.cos(turn) * 110, YARD.h / 2 + Math.sin(turn) * 150];
}

/** One step of somebody who goes that way, held by the walls and the posts. */
export function walk([x, y]: At, [dx, dy]: At, hot: boolean, around: At[], dt: number): At {
  // Whoever has the potato is a little faster, or would never catch anybody.
  const speed = SPEED * (hot ? 1.16 : 1) * dt;
  let nx = x + dx * speed;
  let ny = y + dy * speed;
  for (const [px, py] of around) {
    const far = Math.hypot(nx - px, ny - py) || 1;
    if (far >= POST + BODY) continue;
    nx = px + ((nx - px) / far) * (POST + BODY);
    ny = py + ((ny - py) / far) * (POST + BODY);
  }
  return [Math.min(YARD.w - BODY, Math.max(BODY, nx)), Math.min(YARD.h - BODY, Math.max(BODY, ny))];
}

/** Which way the shadow goes: after whoever is near if it has the potato, and away from them if it does not. */
export function shadowWay(me: At, them: At, hot: boolean, time: number): At {
  const [dx, dy] = [them[0] - me[0], them[1] - me[1]];
  const far = Math.hypot(dx, dy) || 1;
  if (hot) return [(dx / far) * 0.86, (dy / far) * 0.86];
  // Away, but also towards the middle, or it would end in a corner.
  const [mx, my] = [YARD.w / 2 - me[0], YARD.h / 2 - me[1]];
  const way: At = [-dx / far + mx / 130 + Math.sin(time / 700) * 0.5, -dy / far + my / 170 + Math.cos(time / 900) * 0.5];
  const long = Math.hypot(...way) || 1;
  return far > 190 ? [0, 0] : [(way[0] / long) * 0.8, (way[1] / long) * 0.8];
}
