// A player for pictures, tests and the video: it looks ahead and it is late, like a person.
import { METRE } from './wind';
import type { Game } from './game';

export function play(g: Game, dt: number, ahead = 80, gain = 9) {
  const f = g.flight;
  if (g.phase !== 'fly') return;
  let to = f.wind.middle(f.m + ahead / METRE);
  // It goes for the bows that are inside the wind.
  const b = f.wind.bow(f.next),
    d = b.m - f.m;
  if (d > 0 && d < 26) to = to + (b.x - to) * 0.8;
  f.want += (to - f.want) * Math.min(1, gain * dt);
}
