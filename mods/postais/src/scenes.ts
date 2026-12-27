import type { Context2D } from '@zwosocial/mod/game';

/** A card: what moves on it, and what it says when nobody wrote anything. */
export type Card = 'festa' | 'flor' | 'barco' | 'papagaio' | 'noite';
export const CARDS: readonly { id: Card; name: { pt: string; en: string }; words: { pt: string; en: string } }[] = [
  { id: 'festa', name: { pt: 'Festa', en: 'Party' }, words: { pt: 'Parabéns!', en: 'Congratulations!' } },
  { id: 'flor', name: { pt: 'Flor', en: 'Flower' }, words: { pt: 'Agradeço muito', en: 'Thank you' } },
  { id: 'barco', name: { pt: 'Barco', en: 'Boat' }, words: { pt: 'Quantas saudades', en: 'I miss you' } },
  { id: 'papagaio', name: { pt: 'Papagaio', en: 'Kite' }, words: { pt: 'Boa sorte', en: 'Good luck' } },
  { id: 'noite', name: { pt: 'Noite', en: 'Night' }, words: { pt: 'Boa noite', en: 'Sleep well' } },
];

/** Every card is drawn on a page of this size, whatever room there is. */
export const W = 300;
export const H = 200;

const TURN = Math.PI * 2;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => 1 - (1 - clamp(t)) ** 3;
/** Past the end, and back to it. */
const pop = (t: number) => {
  const x = clamp(t) - 1;
  return 1 + 2.7 * x * x * x + 1.7 * x * x;
};
/** Always the same number for the same piece, between 0 and 1. */
const dice = (n: number, k = 0) => {
  const x = Math.sin(n * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

function sky(c: Context2D, ...colors: string[]): void {
  const g = c.createLinearGradient(0, 0, 0, H);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
}
function disc(c: Context2D, x: number, y: number, r: number): void {
  c.beginPath();
  c.arc(x, y, r, 0, TURN);
  c.fill();
}

/** Rockets that leave one after the other, each to a place of its own. */
const ROCKETS = 5;
const ROUND = 3.5;
const RISES = 0.6;
function rockets(c: Context2D, t: number): void {
  for (let i = 0; i < ROCKETS; i++) {
    const at = t + 1.4 - i * (ROUND / ROCKETS) + ROUND * 4;
    const [own, round] = [at % ROUND, Math.floor(at / ROUND)];
    const [x, y] = [46 + dice(i, round) * 208, 54 + dice(i + 9, round) * 44];
    c.strokeStyle = ['#FFD166', '#8BE9FD', '#FF9EC4', '#C6F68D', '#FFFFFF'][(i + round) % 5];
    c.lineCap = 'round';
    if (own < RISES) {
      const up = ease(own / RISES);
      c.globalAlpha = 0.9 * (1 - up * 0.6);
      c.lineWidth = 1.8;
      c.beginPath();
      c.moveTo(x + 3 * (1 - up), lerp(H, y, clamp(up - 0.16)));
      c.lineTo(x, lerp(H, y, up));
      c.stroke();
      continue;
    }
    // Each spark is a short line that goes away from the middle, slower and slower, and falls.
    const s = (own - RISES) / 1.7;
    if (s >= 1) continue;
    const size = 0.75 + dice(i, round + 3) * 0.5;
    c.lineWidth = 2.1 * (1 - s * 0.75);
    c.globalAlpha = s < 0.45 ? 1 : 1 - (s - 0.45) / 0.55;
    c.beginPath();
    for (let k = 0; k < 28; k++) {
      const a = (k / 28) * TURN + i;
      const far = (k % 2 ? 44 : 28) * size;
      const [near, end] = [ease(s * 1.7 - 0.22) * far, ease(s * 1.7) * far];
      const fall = 22 * s * s;
      c.moveTo(x + Math.cos(a) * near, y + Math.sin(a) * near + fall * 0.8);
      c.lineTo(x + Math.cos(a) * end, y + Math.sin(a) * end + fall);
    }
    c.stroke();
  }
  c.globalAlpha = 1;
}

function festa(c: Context2D, t: number): void {
  sky(c, '#241046', '#5C2583', '#C9467F');
  rockets(c, t);
  // Paper flags on a string, with a cut in each: the only decoration.
  const FLAGS = 9;
  const on = (p: number) => [p * W, 2 + Math.sin(p * Math.PI) * (24 + Math.sin(t * 0.9) * 2)] as const;
  c.strokeStyle = 'rgba(255,255,255,0.75)';
  c.lineWidth = 1.1;
  c.beginPath();
  for (let i = 0; i <= 24; i++) c.lineTo(...on(i / 24));
  c.stroke();
  for (let i = 0; i < FLAGS; i++) {
    const p = (i + 0.5) / FLAGS;
    const [x, y] = on(p);
    c.save();
    c.translate(x, y);
    c.rotate(Math.cos(p * Math.PI) * 0.22 + Math.sin(t * 2.2 + i * 0.8) * 0.12);
    c.fillStyle = ['#FFD166', '#4ECDC4', '#FF6B6B', '#F7F7F2'][i % 4];
    c.beginPath();
    c.moveTo(-12, 0);
    c.lineTo(12, 0);
    c.lineTo(0, 24);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(36,16,70,0.5)';
    c.beginPath();
    c.moveTo(0, 4);
    c.lineTo(4.6, 8.6);
    c.lineTo(0, 13.2);
    c.lineTo(-4.6, 8.6);
    c.closePath();
    c.fill();
    c.restore();
  }
}

function flor(c: Context2D, t: number): void {
  sky(c, '#FFF3D6', '#FFD9C0');
  const sway = Math.sin(t * 0.9) * 3;
  const [x, y] = [150 + sway, 78];
  c.strokeStyle = '#3F8F5B';
  c.lineWidth = 5;
  c.lineCap = 'round';
  const grown = ease(t / 0.9);
  c.beginPath();
  c.moveTo(150, H + 6);
  c.quadraticCurveTo(146, lerp(H, 140, grown), lerp(150, x, grown), lerp(H, y + 8, grown));
  c.stroke();
  for (const side of [-1, 1]) {
    const s = ease((t - 0.5) / 0.7);
    if (s <= 0) continue;
    c.save();
    c.translate(149, 152 + side * 5);
    c.rotate(side * (0.75 + Math.sin(t * 0.9 + side) * 0.05));
    c.scale(s, s);
    c.fillStyle = '#4FA56C';
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(side * 16, -18, side * 3, -40);
    c.quadraticCurveTo(side * -10, -18, 0, 0);
    c.fill();
    c.restore();
  }
  // Two rows of petals: the ones behind open first.
  for (const [n, long, wide, color, after] of [[12, 50, 13, '#F08A24', 0.7], [12, 40, 11, '#FFB627', 1]] as const) {
    for (let i = 0; i < n; i++) {
      const s = pop((t - after - i * 0.045) / 0.6);
      if (t < after + i * 0.045) continue;
      c.save();
      c.translate(x, y);
      c.rotate((i / n) * TURN + (long === 40 ? TURN / 24 : 0) + Math.sin(t * 0.7) * 0.03);
      c.scale(s, s);
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(0, -6);
      c.bezierCurveTo(wide, -long * 0.4, wide * 0.8, -long * 0.85, 0, -long);
      c.bezierCurveTo(-wide * 0.8, -long * 0.85, -wide, -long * 0.4, 0, -6);
      c.fill();
      c.restore();
    }
  }
  const middle = pop((t - 1.4) / 0.5);
  if (t > 1.4) {
    c.fillStyle = '#6B3E1D';
    disc(c, x, y, 14 * middle);
    c.fillStyle = '#A8652F';
    for (let i = 0; i < 18; i++) {
      const [a, r] = [i * 2.39996, 2.6 * Math.sqrt(i)];
      disc(c, x + Math.cos(a) * r * middle, y + Math.sin(a) * r * middle, 1.2);
    }
  }
  c.fillStyle = '#FFB627';
  for (let i = 0; i < 7; i++) {
    const s = (t * 0.13 + dice(i)) % 1;
    c.globalAlpha = 0.75 * Math.sin(s * Math.PI) * clamp(t - 1.6);
    c.save();
    c.translate(dice(i, 1) * W + Math.sin(t + i * 2) * 14, s * (H + 20) - 10);
    c.rotate(t * (0.6 + dice(i, 2)) + i);
    c.beginPath();
    c.ellipse(0, 0, 5, 2.4, 0, 0, TURN);
    c.fill();
    c.restore();
  }
  c.globalAlpha = 1;
}

function barco(c: Context2D, t: number): void {
  sky(c, '#33205E', '#B4456E', '#FF9A56', '#FFD08A');
  const sea = 122;
  c.fillStyle = '#FFE9B8';
  disc(c, 196, sea - 6, 30);
  c.fillStyle = 'rgba(255,233,184,0.18)';
  disc(c, 196, sea - 6, 44 + Math.sin(t) * 1.5);
  // A few birds, far away.
  c.strokeStyle = 'rgba(51,32,94,0.75)';
  c.lineWidth = 1.6;
  c.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const x = ((t * 7 + i * 23 + 40) % 380) - 40;
    const y = 36 + i * 7 + Math.sin(t * 0.8 + i) * 3;
    const wing = Math.sin(t * 5 + i * 1.7) * 2.6;
    c.beginPath();
    c.moveTo(x - 6, y - wing);
    c.quadraticCurveTo(x - 2, y - 1, x, y);
    c.quadraticCurveTo(x + 2, y - 1, x + 6, y - wing);
    c.stroke();
  }
  const g = c.createLinearGradient(0, sea, 0, H);
  g.addColorStop(0, '#C65A62');
  g.addColorStop(1, '#2A1B52');
  c.fillStyle = g;
  c.fillRect(0, sea, W, H - sea);
  for (let i = 0; i < 9; i++) {
    const y = sea + 3 + i * 7.5;
    const wide = (34 - i * 2.4) * (0.75 + 0.25 * Math.sin(t * 2 + i * 1.3));
    c.globalAlpha = 0.75 - i * 0.075;
    c.fillStyle = '#FFE2A8';
    c.beginPath();
    c.roundRect(196 - wide + Math.sin(t * 1.4 + i) * 3, y, wide * 2, 2.4, 1.2);
    c.fill();
  }
  c.globalAlpha = 1;
  const x = 96 + Math.sin(t * 0.25) * 14;
  const y = sea + 16 + Math.sin(t * 1.3) * 1.8;
  c.save();
  c.translate(x, y);
  c.rotate(Math.sin(t * 1.3 + 0.7) * 0.035);
  c.fillStyle = 'rgba(26,16,52,0.35)';
  c.beginPath();
  c.ellipse(0, 9, 48, 4, 0, 0, TURN);
  c.fill();
  c.fillStyle = '#1A1034';
  c.beginPath();
  c.moveTo(-50, -7);
  c.quadraticCurveTo(-34, 9, 0, 9);
  c.quadraticCurveTo(34, 9, 50, -7);
  c.quadraticCurveTo(20, 0, 0, 0);
  c.quadraticCurveTo(-20, 0, -50, -7);
  c.fill();
  // Somebody with an oar.
  c.strokeStyle = '#1A1034';
  c.lineWidth = 2.4;
  const pull = Math.sin(t * 1.3) * 7;
  c.beginPath();
  c.moveTo(8 + pull * 0.4, -26);
  c.lineTo(24 + pull, 13);
  c.stroke();
  c.beginPath();
  c.moveTo(-6, 1);
  c.quadraticCurveTo(-7, -20, 0, -24);
  c.quadraticCurveTo(7, -20, 5, 1);
  c.fill();
  c.lineWidth = 3.4;
  c.beginPath();
  c.moveTo(1, -19);
  c.lineTo(11 + pull * 0.6, -14);
  c.stroke();
  disc(c, 0.5, -30, 5);
  c.restore();
}

function papagaio(c: Context2D, t: number): void {
  sky(c, '#3FA7E0', '#A9DDF7', '#F4FBFF');
  c.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 4; i++) {
    const s = 0.7 + dice(i) * 0.7;
    const x = ((t * (6 + i * 3) + dice(i, 1) * 420) % 420) - 60;
    const y = 30 + dice(i, 2) * 100;
    for (const [dx, dy, r] of [[-16, 3, 10], [0, -3, 14], [16, 3, 11]] as const) disc(c, x + dx * s, y + dy * s, r * s);
    c.beginPath();
    c.roundRect(x - 26 * s, y + 3 * s, 52 * s, 10 * s, 5 * s);
    c.fill();
  }
  const up = ease(t / 2.2);
  const x = lerp(70, 178, up) + Math.sin(t * 0.9) * 13;
  const y = lerp(190, 62, up) + Math.sin(t * 1.5) * 7;
  c.strokeStyle = 'rgba(30,50,80,0.5)';
  c.lineWidth = 1.1;
  c.beginPath();
  c.moveTo(24, H);
  c.quadraticCurveTo(lerp(60, 120, up), 186, x, y + 6);
  c.stroke();
  const tilt = 0.42 + Math.sin(t * 0.9 + 1) * 0.16;
  // The tail follows, late.
  const tail: [number, number][] = [];
  for (let i = 0; i <= 14; i++) {
    const back = t - i * 0.055;
    tail.push([x - Math.sin(tilt) * (34 + i * 5) + Math.sin(back * 4) * i * 0.85, y + Math.cos(tilt) * (34 + i * 5)]);
  }
  c.strokeStyle = '#E4572E';
  c.lineWidth = 1.6;
  c.beginPath();
  tail.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b)));
  c.stroke();
  tail.forEach(([a, b], i) => {
    if (i % 4 !== 2) return;
    c.save();
    c.translate(a, b);
    c.rotate(Math.sin(t * 4 - i) * 0.6);
    c.fillStyle = i % 8 === 2 ? '#FFC145' : '#E4572E';
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(-7, -4);
    c.lineTo(-7, 4);
    c.closePath();
    c.moveTo(0, 0);
    c.lineTo(7, -4);
    c.lineTo(7, 4);
    c.closePath();
    c.fill();
    c.restore();
  });
  c.save();
  c.translate(x, y);
  c.rotate(tilt);
  const sides = [['#E4572E', 0, -34, 24, -4], ['#FFC145', 24, -4, 0, 36], ['#F2F2EE', 0, 36, -24, -4], ['#17324D', -24, -4, 0, -34]] as const;
  for (const [color, ax, ay, bx, by] of sides) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, -4);
    c.lineTo(ax, ay);
    c.lineTo(bx, by);
    c.closePath();
    c.fill();
  }
  c.strokeStyle = 'rgba(23,50,77,0.55)';
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(0, -34);
  c.lineTo(0, 36);
  c.moveTo(-24, -4);
  c.lineTo(24, -4);
  c.stroke();
  c.restore();
}

function noite(c: Context2D, t: number): void {
  sky(c, '#0B1033', '#1F2A63', '#4A4A8F');
  c.fillStyle = '#FFFFFF';
  for (let i = 0; i < 46; i++) {
    c.globalAlpha = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(t * (0.8 + dice(i, 3) * 1.6) + i * 2));
    disc(c, dice(i) * W, dice(i, 1) * 130, 0.6 + dice(i, 2) * 1.1);
  }
  c.globalAlpha = 1;
  const shot = (t % 5.2) - 1.4;
  if (shot > 0 && shot < 0.8) {
    const s = shot / 0.8;
    const [x, y] = [lerp(40, 190, s), lerp(18, 62, s)];
    const g = c.createLinearGradient(x - 52, y - 15, x, y);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(255,255,255,0.95)');
    c.strokeStyle = g;
    c.globalAlpha = Math.sin(s * Math.PI);
    c.lineWidth = 2;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x - 52, y - 15);
    c.lineTo(x, y);
    c.stroke();
    c.globalAlpha = 1;
  }
  const up = ease(t / 1.6);
  const moon = lerp(120, 48, up);
  c.fillStyle = 'rgba(255,241,204,0.10)';
  disc(c, 228, moon, 42 + Math.sin(t * 0.8) * 2);
  c.fillStyle = '#FFF1CC';
  disc(c, 228, moon, 24);
  c.fillStyle = 'rgba(214,190,140,0.55)';
  for (const [dx, dy, r] of [[-8, -5, 4.5], [7, 6, 5.5], [5, -11, 2.8], [-6, 10, 2.6]] as const) disc(c, 228 + dx, moon + dy, r);
  for (const [color, base, tall, k] of [['#232B5E', 150, 12, 0.021], ['#141A40', 166, 9, 0.034]] as const) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, H);
    for (let x = 0; x <= W; x += 10) c.lineTo(x, base + Math.sin(x * k + base) * tall);
    c.lineTo(W, H);
    c.closePath();
    c.fill();
  }
  // An imbondeiro, awake: its lights go on one by one.
  c.save();
  c.translate(66, 170);
  c.fillStyle = '#0A0E29';
  c.beginPath();
  c.moveTo(-15, 8);
  c.bezierCurveTo(-9, -8, -13, -26, -8, -46);
  c.lineTo(8, -46);
  c.bezierCurveTo(13, -26, 9, -8, 15, 8);
  c.closePath();
  c.fill();
  c.strokeStyle = '#0A0E29';
  c.lineCap = 'round';
  const ends: [number, number][] = [];
  for (const [a, long, thick] of [[-1.25, 34, 5], [-0.75, 38, 6], [-0.2, 36, 6], [0.3, 38, 6], [0.85, 36, 5], [1.3, 32, 4]] as const) {
    const [x, y] = [Math.sin(a) * long, -46 - Math.cos(a) * long * 0.72];
    c.lineWidth = thick;
    c.beginPath();
    c.moveTo(a * 5, -42);
    c.quadraticCurveTo(x * 0.4, -58, x, y);
    c.stroke();
    ends.push([x, y]);
  }
  for (const [x, y] of ends) {
    c.beginPath();
    c.ellipse(x, y - 2, 12, 6, 0, 0, TURN);
    c.fill();
  }
  ends.forEach(([x, y], i) => {
    const s = clamp((t - 1.2 - i * 0.22) / 0.4) * (0.65 + 0.35 * Math.sin(t * 1.7 + i * 2));
    c.fillStyle = '#FFD98A';
    c.globalAlpha = Math.max(0, s);
    disc(c, x + (i % 2 ? 3 : -4), y - 1, 1.7);
  });
  c.globalAlpha = 1;
  c.restore();
}

const SCENES: Record<Card, (c: Context2D, t: number) => void> = { festa, flor, barco, papagaio, noite };
/** What the words are written with, to be read over each of them. */
const INK: Record<Card, { color: string; shadow: string; y: number }> = {
  festa: { color: '#FFFFFF', shadow: 'rgba(43,16,85,0.8)', y: 142 },
  flor: { color: '#7A3E12', shadow: 'rgba(255,243,214,0.9)', y: 168 },
  barco: { color: '#FFFFFF', shadow: 'rgba(26,16,52,0.8)', y: 172 },
  papagaio: { color: '#17324D', shadow: 'rgba(255,255,255,0.9)', y: 164 },
  noite: { color: '#FFFFFF', shadow: 'rgba(11,16,51,0.9)', y: 118 },
};

/** The words in one line or two, as large as they fit. */
export function lay(words: string, measure: (line: string, size: number) => number, room = W - 40): { lines: string[]; size: number } {
  const parts = words.trim().split(/\s+/);
  let best = { lines: [words.trim()], size: 0 };
  const sized = (lines: string[]) => Math.min(30, ...lines.map((l) => (room / Math.max(1, measure(l, 100))) * 100));
  best.size = sized(best.lines);
  for (let i = 1; i < parts.length; i++) {
    const lines = [parts.slice(0, i).join(' '), parts.slice(i).join(' ')];
    const size = sized(lines);
    // Two lines take more of the picture, so they have to be worth it.
    if (size > best.size * 1.25) best = { lines, size };
  }
  return { ...best, size: Math.max(11, best.size) };
}

/** One card at a moment, whatever the size of where it is drawn. */
export function drawCard(c: Context2D, card: Card, words: string, t: number, width: number, height: number): void {
  c.save();
  const scale = Math.max(width / W, height / H);
  c.translate((width - W * scale) / 2, (height - H * scale) / 2);
  c.scale(scale, scale);
  SCENES[card](c, t);
  if (words.trim()) {
    const ink = INK[card];
    const { lines, size } = lay(words, (line, s) => {
      c.font = `bold ${s}px sans-serif`;
      return c.measureText(line).width;
    });
    c.font = `bold ${size}px sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = ink.color;
    lines.forEach((line, i) => {
      const s = clamp((t - 0.35 - i * 0.12) / 0.55);
      c.globalAlpha = s;
      c.setShadow({ color: ink.shadow, blur: 8 });
      c.save();
      c.translate(W / 2, ink.y + (i - (lines.length - 1) / 2) * size * 1.16);
      c.scale(0.8 + 0.2 * pop(s), 0.8 + 0.2 * pop(s));
      c.fillText(line, 0, 0, W - 32);
      c.restore();
    });
    c.setShadow(null);
    c.globalAlpha = 1;
  }
  c.restore();
}
