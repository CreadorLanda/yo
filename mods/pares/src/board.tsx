import { Canvas, type Context2D } from '@zwosocial/mod/game';
import { haptic, t, useEffect, useRef, useState, useTheme } from '@zwosocial/mod/ui';

import { SYMBOLS } from './symbols';
import type { Table } from './table';

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
/** Seconds that two different cards are left to be seen. */
const SHOWS = 1.1;
const TAPS_WITHIN = 14;

type Grid = { cols: number; rows: number; w: number; h: number; gap: number; left: number; top: number };
/** The arrangement with the largest cards for this much room. */
export function gridFor(cards: number, width: number, height: number, gap = 8): Grid {
  let best: Grid = { cols: 1, rows: cards, w: 0, h: 0, gap, left: 0, top: 0 };
  for (let cols = 2; cols <= cards; cols++) {
    if (cards % cols) continue;
    const rows = cards / cols;
    const w = Math.min((width - gap * (cols + 1)) / cols, ((height - gap * (rows + 1)) / rows) * 0.8);
    if (w > best.w) best = { cols, rows, w, h: w / 0.8, gap, left: 0, top: 0 };
  }
  best.left = (width - best.cols * (best.w + gap) + gap) / 2;
  best.top = (height - best.rows * (best.h + gap) + gap) / 2;
  return best;
}
const spot = (g: Grid, i: number) => ({ x: g.left + (i % g.cols) * (g.w + g.gap), y: g.top + Math.floor(i / g.cols) * (g.h + g.gap) });
export function cardAt(g: Grid, cards: number, x: number, y: number): number | null {
  const [col, row] = [Math.floor((x - g.left + g.gap / 2) / (g.w + g.gap)), Math.floor((y - g.top + g.gap / 2) / (g.h + g.gap))];
  const i = row * g.cols + col;
  return col >= 0 && col < g.cols && row >= 0 && i < cards ? i : null;
}

function back(c: Context2D, w: number, h: number): void {
  c.fillStyle = 'primary';
  c.beginPath();
  c.roundRect(-w / 2, -h / 2, w, h, w * 0.16);
  c.fill();
  // One small woven sign in the middle, and nothing else.
  c.fillStyle = 'rgba(255,255,255,0.24)';
  const s = w * 0.13;
  for (const [x, y] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as const) {
    c.beginPath();
    c.moveTo(x * s * 1.15, y * s * 1.15 - s * 0.9);
    c.lineTo(x * s * 1.15 + s * 0.9, y * s * 1.15);
    c.lineTo(x * s * 1.15, y * s * 1.15 + s * 0.9);
    c.lineTo(x * s * 1.15 - s * 0.9, y * s * 1.15);
    c.closePath();
    c.fill();
  }
}
function front(c: Context2D, w: number, h: number, symbol: number, dark: boolean, mine: boolean): void {
  c.fillStyle = dark ? '#F4F1EA' : '#FFFFFF';
  c.beginPath();
  c.roundRect(-w / 2, -h / 2, w, h, w * 0.16);
  c.fill();
  c.strokeStyle = mine ? 'primary' : dark ? 'rgba(0,0,0,0.12)' : 'border';
  c.lineWidth = mine ? 2.4 : 1.2;
  c.stroke();
  c.save();
  c.scale(w / 56, w / 56);
  SYMBOLS[symbol % SYMBOLS.length].draw(c);
  c.restore();
}

type Card = { open: number; gone: number; dealt: number; held: number };

/** The table with its cards. It only moves while something on it does. */
export function Board({ s, mine, onFlip, height }: { s: Table; /** It is this person's turn. */ mine: boolean; onFlip?: (place: number) => void; height?: number }) {
  const { dark, calm } = useTheme();
  const cards = useRef<Card[]>([]);
  const was = useRef(-1);
  /** Two different ones, until when they are still seen. */
  const missed = useRef({ key: '', until: 0 });
  const down = useRef<{ x: number; y: number } | null>(null);
  const room = useRef<Grid | null>(null);
  const [still, setStill] = useState(false);
  const said = `${s.n} ${s.up.join()} ${Object.keys(s.took).length} ${s.missed} ${dark}`;
  useEffect(() => setStill(false), [said]);

  return (
    <Canvas
      paused={still}
      label={t({ pt: `${s.cards.length - Object.keys(s.took).length} cartas na mesa`, en: `${s.cards.length - Object.keys(s.took).length} cards on the table` })}
      style={height ? { width: '100%', height } : { flex: 1, width: '100%' }}
      onFrame={(c, { dt, time, width, height: tall }) => {
        const g = (room.current = gridFor(s.cards.length, width, tall));
        if (was.current !== s.n) {
          // Another table: its cards come down one by one, unless this phone came late to it.
          const fresh = was.current >= 0 || (!s.up.length && !Object.keys(s.took).length);
          cards.current = s.cards.map((_, i) => ({ open: 0, gone: s.took[i] ? 1 : 0, dealt: fresh && !calm ? -i * 0.028 : 1, held: 0 }));
          was.current = s.n;
        }
        const key = s.missed ? `${s.n} ${s.up.join()}` : '';
        if (key !== missed.current.key) missed.current = { key, until: time + SHOWS };
        let moving = false;
        const go = (v: number, to: number, seconds: number) => {
          const next = calm ? to : v < to ? Math.min(to, v + dt / seconds) : Math.max(to, v - dt / seconds);
          if (next !== to || v !== to) moving = true;
          return next;
        };
        s.cards.forEach((symbol, i) => {
          const card = cards.current[i];
          const taken = s.took[i] !== undefined;
          const shown = taken || (s.up.includes(i) && (!s.missed || time < missed.current.until));
          if (s.missed && s.up.includes(i) && time < missed.current.until) moving = true;
          card.open = go(card.open, shown ? 1 : 0, 0.26);
          card.dealt = go(card.dealt, 1, 0.34);
          // It is seen before it goes.
          card.gone = taken ? (card.open < 1 ? 0 : go(card.gone, 1, 0.75)) : 0;
          if (card.dealt <= 0) return;
          const { x, y } = spot(g, i);
          const turn = ease(card.open);
          const away = clamp((card.gone - 0.45) / 0.55);
          if (away >= 1) {
            c.fillStyle = 'text/6';
            c.beginPath();
            c.roundRect(x + g.w * 0.08, y + g.h * 0.08, g.w * 0.84, g.h * 0.84, g.w * 0.14);
            c.fill();
            return;
          }
          const jump = Math.sin(clamp(card.gone / 0.45) * Math.PI);
          const come = 1 - (1 - card.dealt) ** 3;
          c.save();
          c.globalAlpha = come * (1 - away);
          c.translate(x + g.w / 2, y + g.h / 2 - (1 - come) * 40 - Math.sin(card.open * Math.PI) * 6 - away * 26);
          const size = (1 + jump * 0.12) * (1 - away * 0.35);
          c.scale(Math.max(0.02, Math.abs(1 - 2 * turn)) * size, size);
          c.setShadow({ color: 'rgba(0,0,0,0.18)', blur: 5 + Math.sin(card.open * Math.PI) * 8, y: 2 });
          if (turn < 0.5) back(c, g.w, g.h);
          else front(c, g.w, g.h, symbol, dark, taken);
          c.restore();
        });
        if (!moving && !still) setStill(true);
      }}
      onTouch={
        onFlip &&
        (({ kind, x, y }) => {
          if (kind === 'down') down.current = { x, y };
          if (kind !== 'up' || !down.current || !room.current) return;
          const moved = Math.hypot(x - down.current.x, y - down.current.y);
          down.current = null;
          const i = moved <= TAPS_WITHIN ? cardAt(room.current, s.cards.length, x, y) : null;
          if (i === null || s.took[i] !== undefined || (s.up.length === 1 && s.up.includes(i))) return;
          haptic(mine ? 'firm' : 'light');
          onFlip(i);
        })
      }
    />
  );
}
