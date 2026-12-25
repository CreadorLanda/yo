import { zwo } from '@zwosocial/games';
import { BODY, POST, YARD, type At, type Runner } from './rules';

const canvas = document.querySelector('canvas')!;
const pen = canvas.getContext('2d')!;
const pictures = new Map<string, HTMLImageElement>();
let sparks: { x: number; y: number; vx: number; vy: number; left: number; color: string }[] = [];
let shake = 0;

type Scene = {
  all: Runner[];
  around: At[];
  hot: string;
  /** From 0 to 1: how near it is to bursting. */ heat: number;
  me: string;
  stick: { from: At; to: At } | null;
};

export function draw({ all, around, hot, heat, me, stick }: Scene) {
  const sharp = Math.min(devicePixelRatio, 2);
  const [w, h] = [Math.round(innerWidth * sharp), Math.round(innerHeight * sharp)];
  if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
  // The yard goes in the middle of what is left between the words above and the button below.
  const { card, main, ink, dim, pop } = zwo.theme;
  const [top, bottom] = [zwo.insets.top + 30 + 34 * zwo.letters, zwo.insets.bottom + 84];
  const scale = Math.min((innerWidth - 20) / YARD.w, (innerHeight - top - bottom) / YARD.h);
  const [left, down] = [(innerWidth - YARD.w * scale) / 2, top + (innerHeight - top - bottom - YARD.h * scale) / 2];
  pen.setTransform(sharp, 0, 0, sharp, 0, 0);
  pen.clearRect(0, 0, innerWidth, innerHeight);
  pen.translate(left + Math.sin(shake * 60) * shake * 14, down);
  pen.scale(scale, scale);
  shake = Math.max(0, shake - 1 / 30);

  pen.fillStyle = card;
  round(0, 0, YARD.w, YARD.h, 22);
  // One row of cloth along the top.
  pen.fillStyle = zwo.mix(card, pop, 0.75);
  for (let x = 20; x <= YARD.w - 18; x += 14) diamond(x, 12, 3.4);
  for (const [x, y] of around) {
    disc(x, y + 5, POST, zwo.mix(card, main, 0.42));
    disc(x, y, POST, zwo.mix(card, main, 0.2));
  }

  const now = performance.now() / 1000;
  for (const runner of [...all].sort((a, b) => Number(a.id === hot) - Number(b.id === hot))) {
    const [x, y] = runner.at;
    pen.globalAlpha = runner.out ? 0.25 : runner.player?.away ? 0.5 : 1;
    if (runner.id === hot) {
      // It beats faster and glows more as it burns down.
      const beat = zwo.calm ? 0.5 : (Math.sin(now * (6 + heat * 26)) + 1) / 2;
      disc(x, y, BODY + 7 + beat * (4 + heat * 8), zwo.mix(card, pop, 0.3 + heat * 0.35));
    }
    disc(x, y + 3, BODY, zwo.mix(card, ink, 0.28));
    disc(x, y, BODY, runner.color);
    face(runner);
    if (runner.id === me) ring(x, y, BODY + 3, ink);
    pen.fillStyle = dim;
    pen.font = `600 ${10.5 * Math.min(1.3, zwo.letters)}px system-ui, sans-serif`;
    const wins = runner.player?.get('wins', 0);
    pen.fillText(runner.name.slice(0, 12) + (wins ? ` · ${wins}` : ''), x, y + BODY + 13);
    if (runner.id === hot) potato(x + 13, y - 15, heat, now);
    pen.globalAlpha = 1;
  }
  sparks = sparks.filter((s) => (s.left -= 1 / 60) > 0);
  for (const s of sparks) {
    s.x += s.vx / 60;
    s.y += s.vy / 60;
    disc(s.x, s.y, s.left * 7, s.color);
  }

  if (!stick) return;
  pen.setTransform(sharp, 0, 0, sharp, 0, 0);
  pen.globalAlpha = 0.3;
  ring(...stick.from, 44, dim);
  disc(...stick.to, 15, dim);
  pen.globalAlpha = 1;
}

/** Their picture if they show one, and the first letter of their name if they do not. */
function face({ at: [x, y], name, player }: Runner) {
  const url = player?.avatarUrl;
  if (url && !pictures.has(url)) pictures.set(url, Object.assign(new Image(), { src: url }));
  const picture = url && pictures.get(url);
  pen.textAlign = 'center';
  if (picture && picture.complete && picture.naturalWidth) {
    pen.save();
    pen.beginPath();
    pen.arc(x, y, BODY - 2, 0, 7);
    pen.clip();
    pen.drawImage(picture, x - BODY, y - BODY, BODY * 2, BODY * 2);
    pen.restore();
    return;
  }
  pen.fillStyle = player ? '#fff' : zwo.theme.ground;
  pen.font = '800 17px system-ui, sans-serif';
  pen.fillText(name.slice(0, 1).toUpperCase(), x, y + 6);
}

function potato(x: number, y: number, heat: number, now: number) {
  const { pop, ink } = zwo.theme;
  pen.save();
  pen.translate(x, y);
  pen.rotate(-0.5 + (zwo.calm ? 0 : Math.sin(now * 30) * heat * 0.2));
  pen.fillStyle = '#8A5A34';
  pen.beginPath();
  pen.ellipse(0, 0, 11, 8, 0, 0, 7);
  pen.fill();
  for (const [px, py] of [
    [-4, -2],
    [3, 2],
    [4, -3],
  ])
    disc(px, py, 1.2, '#5E3A20');
  pen.restore();
  // A small flame, higher and higher.
  const tall = 9 + heat * 12 + (zwo.calm ? 0 : Math.sin(now * 22) * 2);
  for (const [size, colour] of [
    [1, zwo.mix(pop, '#FF3B1F', heat)],
    [0.5, zwo.mix(pop, ink, zwo.theme.dark ? 0.5 : 0)],
  ] as const) {
    pen.fillStyle = colour;
    pen.beginPath();
    pen.moveTo(x - 5 * size, y - 6);
    pen.quadraticCurveTo(x - 6 * size, y - 6 - tall * 0.6 * size, x + 1, y - 6 - tall * size);
    pen.quadraticCurveTo(x + 7 * size, y - 6 - tall * 0.4 * size, x + 5 * size, y - 6);
    pen.fill();
  }
}

/** It bursts in somebody's hands. */
export function burst({ at: [x, y], color }: Runner) {
  if (!zwo.calm) shake = 0.5;
  for (let i = 0; i < 26; i++) {
    const [turn, fast] = [Math.random() * 7, 40 + Math.random() * 160];
    sparks.push({
      x,
      y,
      vx: Math.cos(turn) * fast,
      vy: Math.sin(turn) * fast,
      left: 0.4 + Math.random() * 0.5,
      color: i % 3 ? zwo.theme.pop : color,
    });
  }
}

function disc(x: number, y: number, r: number, colour: string) {
  pen.fillStyle = colour;
  pen.beginPath();
  pen.arc(x, y, r, 0, 7);
  pen.fill();
}
function ring(x: number, y: number, r: number, colour: string) {
  pen.strokeStyle = colour;
  pen.lineWidth = 2.4;
  pen.beginPath();
  pen.arc(x, y, r, 0, 7);
  pen.stroke();
}
function diamond(x: number, y: number, r: number) {
  pen.beginPath();
  pen.moveTo(x, y - r);
  pen.lineTo(x + r, y);
  pen.lineTo(x, y + r);
  pen.lineTo(x - r, y);
  pen.fill();
}
function round(x: number, y: number, w: number, h: number, r: number) {
  pen.beginPath();
  pen.arc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  pen.arc(x + w - r, y + r, r, Math.PI * 1.5, 0);
  pen.arc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  pen.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  pen.fill();
}
