import type { Context2D } from '@zwosocial/mod/game';

const TURN = Math.PI * 2;
type Pen = Context2D;
const path = (c: Pen, color: string, ...points: number[]) => {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.closePath();
  c.fill();
};
const disc = (c: Pen, color: string, x: number, y: number, r: number) => {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, TURN);
  c.fill();
};
const box = (c: Pen, color: string, x: number, y: number, w: number, h: number, r = 0) => {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
};
const line = (c: Pen, color: string, width: number, ...points: number[]) => {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.stroke();
};

/**
 * What is on the cards: things of every day, flat and in two or three colours, each in
 * a square that goes from -20 to 20. All of them have another shape, and not only
 * another colour, for whoever does not tell colours apart.
 */
export const SYMBOLS: readonly { name: { pt: string; en: string }; draw: (c: Pen) => void }[] = [
  {
    name: { pt: 'sol', en: 'sun' },
    draw(c) {
      for (let i = 0; i < 8; i++) line(c, '#F29F05', 3, Math.cos((i / 8) * TURN) * 13, Math.sin((i / 8) * TURN) * 13, Math.cos((i / 8) * TURN) * 18, Math.sin((i / 8) * TURN) * 18);
      disc(c, '#FFC02E', 0, 0, 9.5);
    },
  },
  {
    name: { pt: 'lua', en: 'moon' },
    draw(c) {
      c.fillStyle = '#6E7FD6';
      c.beginPath();
      c.arc(0, 0, 16, 0.9, 5.4);
      c.quadraticCurveTo(-3, -4, 9.9, 12.5);
      c.closePath();
      c.fill();
      disc(c, '#C9D1F7', 11, -7, 2.2);
      disc(c, '#C9D1F7', 14, 3, 1.4);
    },
  },
  {
    name: { pt: 'papagaio', en: 'kite' },
    draw(c) {
      path(c, '#E4572E', 2, -18, 14, -5, 2, 0);
      path(c, '#FFC145', 14, -5, 2, 13, 2, 0);
      path(c, '#2E86AB', 2, 13, -10, -5, 2, 0);
      path(c, '#F2E8D5', -10, -5, 2, -18, 2, 0);
      line(c, '#17324D', 1.6, 2, 13, -2, 16, 2, 19);
    },
  },
  {
    name: { pt: 'tambor', en: 'drum' },
    draw(c) {
      path(c, '#A6532B', -12, -10, 12, -10, 7, 16, -7, 16);
      c.fillStyle = '#F2DFC0';
      c.beginPath();
      c.ellipse(0, -10, 13, 5, 0, 0, TURN);
      c.fill();
      for (const x of [-10, -4, 4, 10]) line(c, '#5E2B12', 1.4, x, -6, x * 0.6, 13);
      line(c, '#D9983B', 2.4, -9.4, 5, 9.4, 5);
    },
  },
  {
    name: { pt: 'peixe', en: 'fish' },
    draw(c) {
      path(c, '#1C7C7D', 8, 0, 19, -9, 19, 9);
      c.fillStyle = '#35B7A6';
      c.beginPath();
      c.ellipse(-3, 0, 14, 9, 0, 0, TURN);
      c.fill();
      disc(c, '#FFFFFF', -10, -2, 2.8);
      disc(c, '#10302F', -10.4, -2, 1.4);
      line(c, '#1C7C7D', 1.8, -2, -5, 0, 0, -2, 5);
    },
  },
  {
    name: { pt: 'manga', en: 'mango' },
    draw(c) {
      c.fillStyle = '#F08A24';
      c.beginPath();
      c.moveTo(4, -12);
      c.bezierCurveTo(20, -10, 18, 14, 2, 16);
      c.bezierCurveTo(-14, 18, -20, 4, -11, -4);
      c.bezierCurveTo(-5, -9, -4, -13, 4, -12);
      c.fill();
      c.fillStyle = 'rgba(224,60,49,0.55)';
      c.beginPath();
      c.ellipse(9, -1, 6, 10, 0.2, 0, TURN);
      c.fill();
      c.fillStyle = '#4C9A54';
      c.beginPath();
      c.moveTo(4, -12);
      c.quadraticCurveTo(10, -22, 19, -17);
      c.quadraticCurveTo(12, -10, 4, -12);
      c.fill();
    },
  },
  {
    name: { pt: 'casa', en: 'house' },
    draw(c) {
      box(c, '#F4E3C1', -12, -2, 24, 18, 1.5);
      path(c, '#C8453B', -17, -1, 0, -17, 17, -1);
      box(c, '#7A4A2B', -4, 5, 8, 11, 1.5);
    },
  },
  {
    name: { pt: 'coração', en: 'heart' },
    draw(c) {
      c.fillStyle = '#E63E62';
      c.beginPath();
      c.moveTo(0, 16);
      c.bezierCurveTo(-24, 0, -16, -17, -7, -15);
      c.quadraticCurveTo(-2, -14, 0, -8);
      c.quadraticCurveTo(2, -14, 7, -15);
      c.bezierCurveTo(16, -17, 24, 0, 0, 16);
      c.fill();
    },
  },
  {
    name: { pt: 'estrela', en: 'star' },
    draw(c) {
      const p: number[] = [];
      for (let i = 0; i < 10; i++) p.push(Math.sin((i / 10) * TURN) * (i % 2 ? 7.4 : 17.5), -Math.cos((i / 10) * TURN) * (i % 2 ? 7.4 : 17.5) + 1);
      path(c, '#F4B400', ...p);
    },
  },
  {
    name: { pt: 'bola', en: 'ball' },
    draw(c) {
      disc(c, '#F5F5F0', 0, 0, 16);
      c.strokeStyle = '#26262B';
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(0, 0, 15.6, 0, TURN);
      c.stroke();
      const p: number[] = [];
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TURN;
        p.push(Math.sin(a) * 6.4, -Math.cos(a) * 6.4);
        line(c, '#26262B', 1.8, Math.sin(a) * 6.4, -Math.cos(a) * 6.4, Math.sin(a) * 14.6, -Math.cos(a) * 14.6);
      }
      path(c, '#26262B', ...p);
    },
  },
  {
    name: { pt: 'barco', en: 'boat' },
    draw(c) {
      path(c, '#3E7CB1', -16, 6, 16, 6, 10, 15, -10, 15);
      path(c, '#F2E8D5', 1, -16, 1, 3, 13, 3);
      path(c, '#E4572E', -1, -11, -1, 3, -10, 3);
    },
  },
  {
    name: { pt: 'folha', en: 'leaf' },
    draw(c) {
      c.fillStyle = '#4C9A54';
      c.beginPath();
      c.moveTo(-14, 14);
      c.bezierCurveTo(-18, -8, 0, -18, 16, -15);
      c.bezierCurveTo(18, 2, 8, 18, -14, 14);
      c.fill();
      line(c, '#2F6B38', 1.8, -16, 16, 9, -9);
      line(c, '#2F6B38', 1.4, -5, 5, -5, -5);
      line(c, '#2F6B38', 1.4, 1, -1, 9, 1);
    },
  },
  {
    name: { pt: 'chapéu de chuva', en: 'umbrella' },
    draw(c) {
      line(c, '#4A3B61', 2.2, 0, -14, 0, 13, 3, 16, 6, 13);
      c.fillStyle = '#8E5BBF';
      c.beginPath();
      c.moveTo(-17, 1);
      c.bezierCurveTo(-15, -20, 15, -20, 17, 1);
      c.quadraticCurveTo(11.5, -4, 6, 1);
      c.quadraticCurveTo(0, -4, -6, 1);
      c.quadraticCurveTo(-11.5, -4, -17, 1);
      c.fill();
    },
  },
  {
    name: { pt: 'chave', en: 'key' },
    draw(c) {
      c.strokeStyle = '#C79A2B';
      c.lineWidth = 4.4;
      c.beginPath();
      c.arc(-8, -7, 7, 0, TURN);
      c.stroke();
      line(c, '#C79A2B', 4.4, -3, -2, 14, 14);
      line(c, '#C79A2B', 3.6, 8, 8, 12, 4);
      line(c, '#C79A2B', 3.6, 13, 13, 17, 9);
    },
  },
  {
    name: { pt: 'flor', en: 'flower' },
    draw(c) {
      for (let i = 0; i < 6; i++) disc(c, '#F070A1', Math.cos((i / 6) * TURN) * 9.5, Math.sin((i / 6) * TURN) * 9.5, 6.4);
      disc(c, '#FFD166', 0, 0, 6);
    },
  },
  {
    name: { pt: 'raio', en: 'bolt' },
    draw(c) {
      path(c, '#F29F05', 4, -18, -11, 3, -1, 3, -5, 18, 12, -4, 1, -4);
    },
  },
  {
    name: { pt: 'gota', en: 'drop' },
    draw(c) {
      c.fillStyle = '#3BA3DC';
      c.beginPath();
      c.moveTo(0, -18);
      c.bezierCurveTo(6, -8, 13, -1, 13, 6);
      c.bezierCurveTo(13, 21, -13, 21, -13, 6);
      c.bezierCurveTo(-13, -1, -6, -8, 0, -18);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.5)';
      c.beginPath();
      c.ellipse(-5, 7, 2.4, 5, 0.3, 0, TURN);
      c.fill();
    },
  },
  {
    name: { pt: 'guitarra', en: 'guitar' },
    draw(c) {
      c.save();
      c.rotate(0.7);
      box(c, '#7A4A2B', -2, -20, 4, 20, 1);
      box(c, '#4A2B17', -3.4, -22, 6.8, 6, 1.5);
      disc(c, '#C7702E', 0, 3, 7);
      disc(c, '#C7702E', 0, 12, 9);
      disc(c, '#4A2B17', 0, 6, 3.2);
      line(c, '#4A2B17', 2, -4, 15, 4, 15);
      c.restore();
    },
  },
];
