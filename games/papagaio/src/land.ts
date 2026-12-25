// The ground: hills with imbondeiros, the houses of the quarter, and the roof
// where the girl stands. Each is a picture painted once, in the theme's hue.
import { css, lch, mix, type Lab } from '../../sdk/color';
import type { Look } from './look';
import { random } from './wind';

type Ctx = CanvasRenderingContext2D;

/** Heights in world units, over the line the girl stands on. */
export const LAND = [
  { h: 250, sink: 20 },
  { h: 210, sink: 40 },
  { h: 150, sink: 150 },
];

/** An imbondeiro: a trunk as fat as a house and short arms held up. */
function imbondeiro(g: Ctx, x: number, y: number, s: number, seed: number) {
  const r = random(seed);
  g.beginPath();
  g.moveTo(x - 0.17 * s, y + 4);
  g.bezierCurveTo(x - 0.12 * s, y - 0.12 * s, x - 0.17 * s, y - 0.3 * s, x - 0.1 * s, y - 0.5 * s);
  g.lineTo(x + 0.1 * s, y - 0.5 * s);
  g.bezierCurveTo(x + 0.17 * s, y - 0.3 * s, x + 0.12 * s, y - 0.12 * s, x + 0.17 * s, y + 4);
  g.fill();
  const arm = (ax: number, ay: number, a: number, len: number, w: number, d: number) => {
    const bx = ax + Math.cos(a) * len,
      by = ay - Math.sin(a) * len;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(ax, ay);
    g.quadraticCurveTo(ax + Math.cos(a) * len * 0.55, ay - Math.sin(a) * len * 0.35, bx, by);
    g.stroke();
    if (d === 0) {
      for (let i = 0; i < 4; i++) {
        g.beginPath();
        g.ellipse(bx + (r() - 0.5) * 0.1 * s, by - r() * 0.03 * s, (0.035 + r() * 0.045) * s, (0.02 + r() * 0.02) * s, 0, 0, 7);
        g.fill();
      }
      return;
    }
    const n = d > 1 ? 3 : 2;
    for (let i = 0; i < n; i++)
      arm(bx, by, a + ((i + 0.5) / n - 0.5) * (1.25 + r() * 0.3) + (Math.PI / 2 - a) * 0.12, len * (0.58 + r() * 0.2), w * 0.58, d - 1);
  };
  g.lineCap = 'round';
  for (const [a, k] of [
    [2.55, 0.85],
    [2.0, 1],
    [1.45, 1.05],
    [0.95, 1],
    [0.5, 0.85],
  ])
    arm(x + Math.cos(a) * 0.07 * s, y - 0.47 * s, a + (r() - 0.5) * 0.16, 0.2 * s * k, 0.062 * s, 2);
}

function hills(g: Ctx, w: number, h: number, base: number, bump: number, seed: number) {
  const r = random(seed),
    a = r() * 6,
    b = r() * 6;
  g.beginPath();
  g.moveTo(0, h);
  for (let x = 0; x <= w; x += 4) g.lineTo(x, h - base - bump * (0.6 * Math.sin(x / 88 + a) + 0.4 * Math.sin(x / 41 + b)));
  g.lineTo(w, h);
  g.fill();
  return (x: number) => h - base - bump * (0.6 * Math.sin(x / 88 + a) + 0.4 * Math.sin(x / 41 + b));
}

/** The line of stepped diamonds that finishes an edge in Zwo. */
export function diamonds(g: Ctx, x0: number, x1: number, y: number, s: number) {
  for (let x = x0; x < x1; x += s * 10)
    for (let i = -3; i <= 3; i++) {
      const n = 3 - Math.abs(i);
      g.fillRect(x + s * 4 + i * s, y - n * s, s + 0.2, (2 * n + 1) * s);
    }
}

export function paintLand(look: Look, w: number, dpr: number, make: () => HTMLCanvasElement) {
  const canvas = (h: number) => {
    const c = make();
    c.width = Math.ceil(w * dpr);
    c.height = Math.ceil(h * dpr);
    const g = c.getContext('2d')!;
    g.scale(dpr, dpr);
    return { c, g };
  };
  const [far, mid, near] = look.land;
  const mist = look.sky(0)[0];
  const fade = (g: Ctx, h: number, top: Lab, low: Lab, from: number) => {
    const l = g.createLinearGradient(0, h - from, 0, h);
    l.addColorStop(0, css(top));
    l.addColorStop(1, css(low));
    return l;
  };

  // Far: hills and their trees, half lost in the light.
  const A = canvas(LAND[0].h);
  A.g.fillStyle = A.g.strokeStyle = fade(A.g, LAND[0].h, far, mix(far, mist, 0.62), 170);
  const y = hills(A.g, w, LAND[0].h, 92, 11, 5);
  for (const [x, s, n] of [
    [-148, 92, 3],
    [124, 118, 8],
    [196, 62, 21],
    [-262, 66, 13],
  ] as const)
    imbondeiro(A.g, w / 2 + x, y(w / 2 + x) + 5, s, n);

  // Middle: the quarter, flat roofs, tanks and aerials.
  const B = canvas(LAND[1].h);
  const g = B.g,
    H = LAND[1].h,
    r = random(41);
  g.fillStyle = g.strokeStyle = fade(g, H, mid, mix(mid, mist, look.dark ? 0.1 : 0.34), 130);
  const lights: [number, number, number, number][] = [];
  let x = -8;
  while (x < w) {
    const wide = 34 + r() * 34,
      tall = 46 + r() * 34 + (r() > 0.8 ? 30 : 0),
      top = H - tall;
    g.fillRect(x, top, wide + 0.6, tall);
    g.fillRect(x - 1.5, top, wide + 3, 3);
    const kind = r();
    if (kind < 0.3) {
      // a tank on its legs
      const tx = x + wide * (0.25 + r() * 0.4);
      g.fillRect(tx, top - 14, 1.4, 14);
      g.fillRect(tx + 11, top - 14, 1.4, 14);
      g.beginPath();
      // `roundRect` came late to the web view of a phone.
      const x0 = tx - 1.5,
        x1 = tx + 14,
        y0 = top - 27,
        y1 = top - 13;
      g.moveTo(x0 + 2.5, y0);
      g.arcTo(x1, y0, x1, y1, 2.5);
      g.arcTo(x1, y1, x0, y1, 2.5);
      g.arcTo(x0, y1, x0, y0, 2.5);
      g.arcTo(x0, y0, x1, y0, 2.5);
      g.closePath();
      g.fill();
    } else if (kind < 0.62) {
      // an aerial
      const tx = x + wide * (0.3 + r() * 0.4),
        th = 20 + r() * 12;
      g.fillRect(tx, top - th, 1.1, th);
      for (let i = 0; i < 4; i++) {
        const l = 11 - i * 1.9;
        g.fillRect(tx + 0.5 - l / 2, top - th + 1 + i * 3.2, l, 1);
      }
    } else if (kind < 0.8) {
      // zinc, sloping one way
      g.beginPath();
      g.moveTo(x - 2, top + 1);
      g.lineTo(x + wide + 2, top - 9);
      g.lineTo(x + wide + 2, top + 1);
      g.fill();
    }
    for (let i = 0; i < 2; i++) if (r() < (look.dark ? 0.62 : 0.3)) lights.push([x + 7 + r() * (wide - 18), top + 11 + r() * 20, 4.6, 6]);
    x += wide + (r() > 0.75 ? 8 + r() * 10 : 0);
  }
  g.fillStyle = look.dark ? css(look.window, 0.92) : css(mix(mid, look.window, 0.62), 0.85);
  for (const l of lights) g.fillRect(...l);

  // Near: the roof she stands on.
  const C = canvas(LAND[2].h + LAND[2].sink);
  const n = C.g,
    F = LAND[2].h;
  n.fillStyle = css(near);
  n.fillRect(0, F, w, LAND[2].sink);
  n.fillStyle = css(look.edge);
  n.fillRect(0, F, w, 3.2);
  n.fillStyle = css(look.dark ? mix(near, look.accent, 0.55) : mix(near, look.accent, 0.8));
  diamonds(n, 4, w, F + 15, 1.35);
  // A pot with a plant.
  const px = w / 2 - 148;
  n.fillStyle = css(near);
  n.beginPath();
  n.moveTo(px - 12, F - 22);
  n.lineTo(px + 12, F - 22);
  n.lineTo(px + 8.5, F + 1);
  n.lineTo(px - 8.5, F + 1);
  n.fill();
  n.fillRect(px - 13.5, F - 25, 27, 5);
  n.strokeStyle = css(near);
  n.lineCap = 'round';
  for (const [a, l] of [
    [-1.05, 30],
    [-0.6, 42],
    [-0.2, 50],
    [0.22, 46],
    [0.62, 39],
    [1.08, 27],
  ]) {
    const ex = px + Math.sin(a) * l,
      ey = F - 24 - Math.cos(a) * l;
    n.beginPath();
    n.moveTo(px, F - 22);
    n.quadraticCurveTo(px + Math.sin(a) * l * 0.25, F - 24 - Math.cos(a) * l * 0.75, ex, ey);
    n.lineWidth = 1.6;
    n.stroke();
    n.save();
    n.translate((px + ex) / 2 + Math.sin(a) * l * 0.18, (F - 24 + ey) / 2 - 3);
    n.rotate(a);
    n.beginPath();
    n.ellipse(0, -l * 0.12, 4.6, l * 0.34, 0, 0, 7);
    n.fill();
    n.restore();
  }
  // The posts of the clothes line.
  for (const q of [92, 178]) {
    n.fillRect(w / 2 + q, F - 92, 3, 93);
    n.fillRect(w / 2 + q - 7, F - 92, 17, 3);
  }
  return [A.c, B.c, C.c];
}

/** The girl, seen from behind. Her arms are drawn on their own, because they move. */
export function paintGirl(look: Look, dpr: number, make: () => HTMLCanvasElement) {
  const c = make();
  c.width = 80 * dpr;
  c.height = 110 * dpr;
  const g = c.getContext('2d')!;
  g.scale(dpr, dpr);
  g.translate(40, 108);
  const skin = css(look.dark ? lch(0.27, 0.05, 40) : lch(0.33, 0.065, 38)),
    hair = css(look.hair);
  g.lineCap = 'round';
  g.strokeStyle = skin;
  g.lineWidth = 6.4;
  g.beginPath();
  g.moveTo(-5, -34);
  g.lineTo(-7.5, -4);
  g.moveTo(5, -34);
  g.lineTo(8.5, -4);
  g.stroke();
  g.fillStyle = css(look.paper);
  g.beginPath();
  g.ellipse(-8.6, -2.4, 5.4, 2.7, 0, 0, 7);
  g.ellipse(9.8, -2.4, 5.4, 2.7, 0, 0, 7);
  g.fill();
  g.fillStyle = skin;
  g.fillRect(-3, -76, 6, 10);
  // Her dress has the colour of the kite.
  g.fillStyle = css(look.accent);
  g.beginPath();
  g.moveTo(-8, -69);
  g.quadraticCurveTo(0, -66, 8, -69);
  g.lineTo(9, -52);
  g.quadraticCurveTo(12, -38, 17, -27);
  g.quadraticCurveTo(0, -22, -17, -27);
  g.quadraticCurveTo(-12, -38, -9, -52);
  g.fill();
  g.fillStyle = css(look.deep);
  g.beginPath();
  g.moveTo(-17, -27);
  g.quadraticCurveTo(0, -22, 17, -27);
  g.lineTo(15.4, -31);
  g.quadraticCurveTo(0, -26.4, -15.4, -31);
  g.fill();
  g.fillStyle = hair;
  g.beginPath();
  g.arc(0, -83, 10.4, 0, 7);
  g.fill();
  g.beginPath();
  g.arc(-11.6, -90, 7.8, 0, 7);
  g.arc(11.6, -90, 7.8, 0, 7);
  g.fill();
  g.fillStyle = css(look.accent);
  g.beginPath();
  g.arc(-7.2, -87.6, 2, 0, 7);
  g.arc(7.2, -87.6, 2, 0, 7);
  g.fill();
  return { c, skin: look.dark ? lch(0.27, 0.05, 40) : lch(0.33, 0.065, 38) };
}
