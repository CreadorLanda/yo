import { zwo } from '@zwosocial/games';
import { TALL, type Kite, type World } from './world';

const canvas = document.querySelector('canvas')!;
const pen = canvas.getContext('2d')!;
let camera = -160;
/** Some people ask their phone for less movement. The game moves, but what is around it can keep still. */
const sway = zwo.calm ? 0 : 1;

/** A colour between two of the theme, worked out once: it is asked for many times in every frame. */
const known = new Map<string, string>();
function tint(from: 'ground' | 'main' | 'pop' | 'ink', to: 'ground' | 'main' | 'pop' | 'ink', much: number) {
  const name = from + to + much;
  if (!known.has(name)) known.set(name, zwo.mix(zwo.theme[from], zwo.theme[to], much));
  return known.get(name)!;
}
zwo.on('theme', () => known.clear());

export function draw(world: World) {
  const sharp = Math.min(devicePixelRatio, 2);
  const [w, h] = [Math.round(innerWidth * sharp), Math.round(innerHeight * sharp)];
  if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
  const scale = h / TALL;
  const wide = w / scale;
  const { child, held, kites, time } = world;
  // It looks ahead of where the child goes, and gets there little by little.
  camera += (child.x + child.vx * 0.12 - wide * 0.4 - camera) * 0.1;

  pen.setTransform(scale, 0, 0, scale, 0, 0);
  pen.lineCap = pen.lineJoin = 'round';
  drawSky(wide);
  pen.translate(-camera, 0);
  const next = held || world.over ? null : world.next();
  for (const kite of kites) drawKite(kite, time, kite === next);
  if (held) line(zwo.theme.ink, 2.4, held.x, held.y + held.dip, child.x, child.y);
  drawChild(world);
}

function line(colour: string, thick: number, ...at: number[]) {
  pen.strokeStyle = colour;
  pen.lineWidth = thick;
  pen.beginPath();
  for (let i = 0; i < at.length; i += 2) pen.lineTo(at[i], at[i + 1]);
  pen.stroke();
}
function shape(colour: string, ...at: number[]) {
  pen.fillStyle = colour;
  pen.beginPath();
  for (let i = 0; i < at.length; i += 2) pen.lineTo(at[i], at[i + 1]);
  pen.fill();
}
function dot(colour: string, x: number, y: number, r: number) {
  pen.fillStyle = colour;
  pen.beginPath();
  pen.arc(x, y, r, 0, 7);
  pen.fill();
}

function drawSky(wide: number) {
  const { dark, pop } = zwo.theme;
  const sky = pen.createLinearGradient(0, 0, 0, TALL);
  sky.addColorStop(0, tint('ground', 'main', dark ? 0.14 : 0.26));
  sky.addColorStop(0.75, tint('ground', 'pop', 0.18));
  pen.fillStyle = sky;
  pen.fillRect(0, 0, wide, TALL);
  // By day a sun going down, and at night the moon.
  dot(dark ? tint('ink', 'pop', 0.22) : tint('ground', 'pop', 0.42), wide * 0.72, 430, 72);
  // Three rows of hills. The further ones move less, and the nearest one is the darkest.
  const hills = dark
    ? [tint('ground', 'main', 0.36), tint('ground', 'main', 0.24), tint('ground', 'main', 0.1)]
    : [tint('ground', 'main', 0.24), tint('ground', 'main', 0.44), tint('main', 'ink', 0.45)];
  for (const [row, colour] of hills.entries()) {
    const at = [0, TALL];
    for (let x = 0; x <= wide + 16; x += 16) {
      const hill = (x + camera * (0.12 + row * 0.2)) / (230 - row * 40) + row * 9;
      at.push(x, TALL - 150 + row * 48 - Math.sin(hill) * 26 - Math.sin(hill * 2.3) * 12);
    }
    shape(colour, ...at, wide + 16, TALL);
  }
  // One row of cloth along the bottom.
  for (let x = -((camera * 0.52) % 26) - 26; x < wide + 26; x += 26) diamond(pop, x, TALL - 16, 5, 5);
}
const diamond = (colour: string, x: number, y: number, w: number, h: number) =>
  shape(colour, x, y - h, x + w, y, x, y + h, x - w, y);

function drawKite({ x, y, dip }: Kite, time: number, next: boolean) {
  const { main, pop, ink } = zwo.theme;
  pen.save();
  pen.translate(x, y + dip + Math.sin(time * 1.6 + x) * 4 * sway);
  const tail = [0, 1, 2, 3, 4].map((i) => [Math.sin(time * 3 * sway + x + i * 0.9) * i * 2.4, 30 + i * 13]);
  line(tint('ground', 'ink', 0.45), 1.6, ...tail.flat());
  for (const i of [2, 4]) diamond(pop, tail[i][0], tail[i][1], 5.5, 3.6);
  pen.rotate(Math.sin(time * 1.3 * sway + x) * 0.07);
  const colour = Math.round(x) % 3 ? 'main' : 'pop';
  shape(colour === 'main' ? main : pop, 0, -31, -24, -4, 0, 33);
  shape(tint(colour, 'ground', 0.32), 0, -31, 24, -4, 0, 33);
  if (next) line(ink, 2.6, 0, -42, 33, -4, 0, 45, -33, -4, 0, -42);
  pen.restore();
}

/** Drawn from the hands down, leaning as the thread does. */
function drawChild({ child, held, time }: World) {
  const { main, pop } = zwo.theme;
  const skin = '#70452F';
  const kick = held ? Math.max(-1, Math.min(1, child.vx / 500)) : Math.sin(time * 14) * 0.7;
  const arm = held ? [6, 14] : [13, 8];
  pen.save();
  pen.translate(child.x, child.y);
  pen.rotate(child.lean);
  pen.scale(1.2, 1.2);
  for (const side of [-1, 1]) line(skin, 5, 0, 0, arm[0] * side, arm[1], 5 * side, 27);
  for (const side of [-1, 1]) line(skin, 5.5, 4 * side, 50, 4.5 * side - kick * 6, 62, 5 * side - kick * (17 + side * 3), 72);
  line(pop, 15, 0, 33, 0, 44);
  line(main, 13, -2, 49, 2, 49);
  dot('#2A1A18', 0, 14, 11.5);
  dot(skin, 1.5, 17, 9);
  for (const side of [-3, 4]) dot('#2A1A18', 1 + side, 17, 1.3);
  pen.restore();
}
