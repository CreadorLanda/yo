import { expect, test } from 'bun:test';

import { boxes, calm, closesOnRelease, coverage, hemPath, letGo, opened, opensOnRelease, pulled, rise, spring, SPRINGS, strip, type Hem } from '../data/cloth-shape';

const REST: Hem = { ax: 327, ay: 66, m: 1.1 };

test('the hem is the one that was approved', () => {
  expect(hemPath(390, REST).line).toBe('M267.0 0.0 Q291.7 22.0 316.4 54.4 Q327.0 69.5 337.6 54.4 Q362.3 22.0 387.0 0.0');
  expect(hemPath(390, { ax: 195, ay: 300, m: 0.34 }).line).toBe('M0.0 233.7 Q84.5 249.9 169.0 291.2 Q195.0 302.7 221.0 291.2 Q305.5 249.9 390.0 233.7');
  expect(hemPath(390, { ax: 195, ay: 300, m: 0.34 }, 844).line).toBe('M0.0 610.3 Q84.5 594.1 169.0 552.8 Q195.0 541.3 221.0 552.8 Q305.5 594.1 390.0 610.3');
});

test('the arms change their sag without a jump as the hem turns over', () => {
  const mid = (m: number) => hemAt(hemPath(390, { ax: 195, ay: 400, m }).line, 85);
  for (let m = -0.3; m < 0.3; m += 0.01) expect(Math.abs(mid(m + 0.01) - mid(m)), `at ${m.toFixed(2)}`).toBeLessThan(2.5);
});

test('drawn in a strip of its own, it is the same hem moved', () => {
  expect(hemPath(390, REST, undefined, 20).line).toBe('M267.0 -20.0 Q291.7 2.0 316.4 34.4 Q327.0 49.5 337.6 34.4 Q362.3 2.0 387.0 -20.0');
});

test('pulled out of sight, there is nothing to draw', () => {
  expect(hemPath(390, { ax: 195, ay: -46, m: 1.1 })).toEqual({ line: '', area: '' });
});

test('open, it covers everything at any size', () => {
  for (const w of [320, 390, 640, 1024, 1440])
    for (const h of [420, 760, 980]) {
      const o = opened(w, h);
      expect(o.ay - rise(w, o) - (o.m * w) / 2, `${w}×${h}`).toBeGreaterThanOrEqual(h);
      // Nothing left to cut, so nothing is turned either: letters stay sharp.
      expect(boxes(w, h, o).turn).toBe(0);
    }
});

test('letting go opens or closes', () => {
  const h = 700;
  expect([[10, 421], [211, 0], [211, -301], [100, 0]].map(([dy, vy]) => opensOnRelease({ dy, vy, h }))).toEqual([true, true, false, false]);
  expect([[-10, -351], [-169, 0], [-100, 0]].map(([dy, vy]) => closesOnRelease({ dy, vy, h }))).toEqual([true, true, false]);
});

test('the tip goes with the finger, and flattens as it is pulled', () => {
  expect(pulled(REST, 390, 0, 0)).toEqual(REST);
  expect(pulled(REST, 390, -100, 320)).toEqual({ ax: 227, ay: 386, m: 0.34 });
  // It cannot leave the screen, nor go up into the header.
  expect(pulled(REST, 390, 400, -90)).toMatchObject({ ax: 390, ay: 54 });
  // Closing, it hangs the other way, and only goes up.
  expect(pulled({ ax: 200, ay: 700, m: 0.3 }, 390, 20, -150, true)).toEqual({ ax: 220, ay: 550, m: -0.22 });
  expect(pulled({ ax: 200, ay: 700, m: 0.3 }, 390, 0, 60, true).ay).toBe(700);
});

test('the springs', () => {
  expect(spring(...SPRINGS.cloth)).toEqual({ mass: 1, stiffness: 170, damping: 2 * 0.9 * Math.sqrt(170), velocity: 0 });
  expect(spring(170, 0.9, 800).velocity).toBe(800);
});

// ── the folds and the hem, over many sizes and shapes ───────────────────────

function* shapes(): Generator<{ w: number; h: number; hem: Hem }> {
  for (const w of [320, 360, 390, 640, 1024, 1440])
    for (const h of [420, 568, 760, 980]) {
      yield { w, h, hem: opened(w, h) };
      for (const ax of [w * 0.12, w * 0.3, w / 2, w * 0.8, w - 63])
        for (const k of [0.25, 0.5, 0.75, 1])
          for (const m of [-0.22, 0, 0.12, 0.3, 0.34, 0.7, 1.1]) if (m < 0.4 || k <= 0.5) yield { w, h, hem: { ax, ay: h * k, m } };
    }
}

/** How low the drawn hem is at `x`, read from the path itself. */
function hemAt(line: string, x: number): number {
  const n = line.match(/-?\d+(\.\d+)?/g)!.map(Number);
  let best = Infinity;
  for (let i = 0; i + 5 < n.length; i += 4) {
    let was: number[] | null = null;
    for (let s = 0; s <= 1.0001; s += 1 / 120) {
      const at = [0, 1].map((j) => (1 - s) ** 2 * n[i + j] + 2 * s * (1 - s) * n[i + 2 + j] + s * s * n[i + 4 + j]);
      if (was && Math.min(was[0], at[0]) <= x && Math.max(was[0], at[0]) >= x)
        best = Math.min(best, was[1] + (at[0] === was[0] ? 0 : ((x - was[0]) / (at[0] - was[0])) * (at[1] - was[1])));
      was = at;
    }
  }
  return best;
}

test('the folds never come out of the cloth', () => {
  let read = 0;
  let least = Infinity;
  for (const { w, hem } of shapes()) {
    const { line } = hemPath(w, hem);
    for (let i = 0; i <= 12; i += 1) {
      const x = (w * i) / 12;
      const cut = hem.ay - rise(w, hem) - Math.max(0, hem.m) * Math.abs(x - hem.ax);
      const low = hemAt(line, x);
      if (cut <= 0 || !Number.isFinite(low)) continue;
      read += 1;
      least = Math.min(least, low - cut);
    }
  }
  expect(read).toBeGreaterThan(20000);
  // Half the woven band, which is what hides the cut.
  expect(least).toBeGreaterThanOrEqual(7.4);
});

test('the two boxes show what is above the cut, and nothing else', () => {
  let read = 0;
  let wrong = '';
  for (const { w, h, hem } of shapes()) {
    const b = boxes(w, h, hem);
    for (let i = 0; i < 16; i += 1) {
      // Spread without chance: the same points every run.
      const [px, py] = [((i * 0.618034 + 0.31) % 1) * w, ((i * 0.754878 + 0.17) % 1) * h];
      const inside = [-b.turn, b.turn].every((turn) => {
        const [dx, dy] = [px - b.x, py - b.y];
        const u = dx * Math.cos(turn) + dy * Math.sin(turn);
        const v = -dx * Math.sin(turn) + dy * Math.cos(turn);
        return Math.abs(u) <= b.r && v <= 0 && v >= -b.r;
      });
      const above = hem.ay - rise(w, hem) - Math.max(0, hem.m) * Math.abs(px - hem.ax) - py;
      if (Math.abs(above) < 1e-6) continue;
      read += 1;
      if (inside !== above > 0) wrong ||= JSON.stringify({ w, h, hem, px, py, inside, above });
    }
  }
  expect(read).toBeGreaterThan(30000);
  expect(wrong).toBe('');
});

/** The hem is drawn in a low strip that goes with the tip; a plain block of cloth fills what is above. */
test('the strip holds the whole hem, on every way down and back up', () => {
  const failed: string[] = [];
  let read = 0;
  for (const [w, h] of [[320, 420], [390, 760], [430, 860], [820, 1180], [1024, 700], [1440, 900]]) {
    const rest = { ax: w - 63, ay: 66, m: 1.1 };
    expect(calm(w, rest)).toEqual(rest);
    expect(calm(w, opened(w, h))).toEqual(opened(w, h));
    const ways: Hem[] = [];
    for (let i = 0; i <= 60; i += 1) {
      const t = i / 60;
      const from = (a: Hem, b: Hem, s: number) => ({ ax: a.ax + (b.ax - a.ax) * s, ay: a.ay + (b.ay - a.ay) * s, m: a.m + (b.m - a.m) * s });
      ways.push(pulled(rest, w, -t * w * 0.5, t * h * 0.9), from(opened(w, h), rest, t * 1.04), from({ ax: w * 0.2, ay: h, m: -0.22 }, rest, t), from({ ax: w, ay: h * 0.6, m: -0.22 }, rest, t));
    }
    for (const way of ways) {
      const hem = calm(w, way);
      const { top, height } = strip(w, hem);
      const { line } = hemPath(w, hem);
      const n = line.match(/-?\d+(\.\d+)?/g)!.map(Number).filter((_, i) => i % 2);
      // An arm that ends at the top, short of the side, leaves nothing to fill.
      const ends = [n[0], n.at(-1)!];
      read += 1;
      // Room for the fringe and the shadow below it.
      if (Math.max(n[0], n[2], n[3], n[4], n[6]) + 18 > top + height) failed.push(`${w}×${h} below ${JSON.stringify(hem)}`);
      if (top > 0 && Math.min(...ends) < top) failed.push(`${w}×${h} above ${JSON.stringify(hem)}, ends ${ends}, top ${top}`);
    }
  }
  expect(read).toBeGreaterThan(1000);
  expect(failed.slice(0, 5)).toEqual([]);
});

test('kept in the strip, the arms never jump', () => {
  // Closing on a tablet, where the strip asks for the most, a point or so at a
  // time: a jump would stay as large however small the step.
  const [w, h] = [820, 1180];
  const [from, to] = [opened(w, h), { ax: w - 63, ay: 66, m: 1.1 }];
  const at = (s: number) => calm(w, { ax: from.ax + (to.ax - from.ax) * s, ay: from.ay + (to.ay - from.ay) * s, m: from.m + (to.m - from.m) * s }).m;
  for (let i = 0; i < 900; i += 1) expect(Math.abs(at((i + 1) / 900) - at(i / 900)), `step ${i}`).toBeLessThan(0.02);
});

test('a finger that has stopped lets go without speed', () => {
  expect(letGo(900, 16)).toBe(900);
  expect(letGo(-900, 80)).toBe(-900);
  // A browser still reports how fast it was before it stopped.
  expect(letGo(-900, 81)).toBe(0);
});

test('only a cloth that was pulled covers anything: going from one resting place to another does not', () => {
  // It tucks away from 66 to -46: measured from there it would be 14% open.
  expect(coverage({ out: false, ay: 66, rest: -46, h: 700 })).toBe(0);
  expect(coverage({ out: true, ay: 66, rest: 66, h: 766 })).toBe(0);
  expect(coverage({ out: true, ay: 416, rest: 66, h: 766 })).toBe(0.5);
  expect(coverage({ out: true, ay: 900, rest: 66, h: 766 })).toBe(1);
  expect(coverage({ out: true, ay: 40, rest: 66, h: 766 })).toBe(0);
});
