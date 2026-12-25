import { zwo } from '@zwosocial/games';
import { catchAt, path, sideOf, type Board, type Side } from './rules';
import { note } from './sound';

const canvas = document.querySelector('canvas')!;
const pen = canvas.getContext('2d')!;
/** How long a seed takes from one pit to the next, in ms. */
const HOP = zwo.calm ? 110 : 150;

type Person = { name: string; wins: number; color: string; away: boolean };
type Scene = {
  board: Board;
  seat: Side;
  people: Person[];
  can: number[];
  touched: number | null;
  /** There is a button below the board. */ button: boolean;
};

// ---- what is on the board now, while seeds are still on their way

let pits: number[] | null = null;
let taken: [number, number] = [0, 0];
type Flight = { from: number; to: number | Side; many: number; store: boolean; at: number; long: number };
let flights: Flight[] = [];
let done: (() => void) | null = null;
export const still = () => !flights.length;

/** Goes from the board that is shown to this one: seed by seed, and then what was taken, pit by pit. */
export function play(board: Board, then: () => void) {
  const now = performance.now();
  if (!pits || board.from === null || board.turn === 0) {
    [pits, taken, flights] = [[...board.pits], [...board.taken], []];
    return then();
  }
  const { from } = board;
  const way = path(pits, from);
  flights = way.map((to, i) => ({ from, to, many: 1, store: false, at: now + i * HOP, long: HOP * 1.6 }));
  // The same sum that the rules did, to know which pits are taken and in what order.
  const after = pits.map((n, pit) => (pit === from ? 0 : n) + way.filter((to) => to === pit).length);
  const side = sideOf(from);
  let at = now + way.length * HOP + 260;
  for (const pit of catchAt(after, way[way.length - 1], side)) {
    flights.push({ from: pit, to: side, many: after[pit], store: true, at, long: 420 });
    at += 240;
  }
  pits[from] = 0;
  done = () => {
    [pits, taken] = [[...board.pits], [...board.taken]];
    then();
  };
}
function advance(now: number) {
  if (!pits || !flights.length) return;
  for (const flight of flights) if (flight.store && now >= flight.at && pits[flight.from]) pits[flight.from] = 0;
  const landed = flights.filter((f) => now >= f.at + f.long);
  for (const { to, many, store } of landed) {
    if (store) taken[to as Side] += many;
    else pits[to]++;
    note(store ? 8 + many : 2 + (to % 6), store ? 1 : 0.6);
    if (store) zwo.haptic('firm');
  }
  flights = flights.filter((f) => !landed.includes(f));
  if (!flights.length) done?.();
}

// ---- where things are: my pits nearest to me, and the seeds always going round the same way

let seen: { x: number; y: number }[] = [];
let size = 30;
export function pitAt(x: number, y: number): number | null {
  const at = seen.findIndex((p) => Math.hypot(p.x - x, p.y - y) < size + 6);
  return at < 0 ? null : at;
}
function layout(seat: Side, button: boolean) {
  const { top, bottom, left, right } = zwo.insets;
  // Above it the words, two lines or three, and a name. Below it another name.
  const words = zwo.letters > 1.15 ? 90 : 46;
  const [above, below] = [18 + words + 28 * zwo.letters, 14 + 30 * zwo.letters + (button ? 66 : 0)];
  const box = { x: left + 14, y: top + above, w: innerWidth - left - right - 28, h: innerHeight - top - bottom - above - below };
  const tall = box.h > box.w;
  // On a tall screen the board stands up: my row on the right, going up, and theirs on the left, coming down.
  const step = tall ? Math.min(box.h / 6.3, box.w / 3.1) : Math.min(box.w / 6.3, (box.h - 44) / 2.4);
  size = step * 0.42;
  const [mx, my] = [box.x + box.w / 2, box.y + box.h / 2];
  seen = Array.from({ length: 12 }, (_, pit) => {
    const at = (pit - seat * 6 + 12) % 12;
    const along = (at < 6 ? at - 2.5 : 8.5 - at) * step;
    const across = (at < 6 ? 0.54 : -0.54) * step;
    return tall ? { x: mx + across, y: my - along } : { x: mx + along, y: my + across };
  });
  return { mx, my, step, tall };
}

/** Always the same places for so many seeds: around the middle, each a third of a turn and a bit after the last. */
const place = (i: number, many: number) => {
  const far = many === 1 ? 0 : size * 0.62 * Math.sqrt((i + 0.5) / Math.max(many, 5));
  return { x: Math.cos(i * 2.4 + 0.6) * far, y: Math.sin(i * 2.4 + 0.6) * far, turn: i * 1.7 };
};
function seed(x: number, y: number, turn: number, big = 1) {
  pen.save();
  pen.translate(x, y);
  pen.rotate(turn);
  oval(0, size * 0.05 * big, size * 0.22 * big, size * 0.17 * big, zwo.mix(zwo.theme.pop, '#3A1E00', 0.45));
  oval(0, 0, size * 0.22 * big, size * 0.17 * big, zwo.theme.pop);
  pen.restore();
}

export function draw({ board, seat, people, can, touched, button }: Scene) {
  const now = performance.now();
  if (!pits) play(board, () => {});
  advance(now);
  const sharp = Math.min(devicePixelRatio, 2);
  const [w, h] = [Math.round(innerWidth * sharp), Math.round(innerHeight * sharp)];
  if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
  pen.setTransform(sharp, 0, 0, sharp, 0, 0);
  pen.clearRect(0, 0, innerWidth, innerHeight);
  const { ground, card, main, ink, dim, pop, dark } = zwo.theme;
  const { mx, my, step, tall } = layout(seat, button);
  const [bw, bh] = tall ? [step * 2.2, step * 6.25] : [step * 6.25, step * 2.2];

  pen.fillStyle = zwo.mix(card, main, dark ? 0.34 : 0.55);
  slab(mx - bw / 2, my - bh / 2 + 6, bw, bh, step * 0.42);
  pen.fillStyle = zwo.mix(card, main, dark ? 0.2 : 0.26);
  slab(mx - bw / 2, my - bh / 2, bw, bh, step * 0.42);
  // One row of cloth between the two sides.
  pen.fillStyle = pop;
  for (let i = -8; i <= 8; i++) diamond(mx + (tall ? 0 : i * step * 0.34), my + (tall ? i * step * 0.34 : 0), step * 0.045);

  const target = touched === null ? [] : path(board.pits, touched);
  const last = target[target.length - 1];
  seen.forEach(({ x, y }, pit) => {
    const mine = can.includes(pit);
    // Carved: the edge nearest to the light is in the shade.
    disc(x, y, size, dark ? zwo.mix(ground, main, 0.04) : zwo.mix(card, main, 0.62));
    disc(x, y + size * 0.07, size * 0.93, dark ? zwo.mix(ground, main, 0.1) : zwo.mix(card, main, 0.44));
    if (mine) ring(x, y, size + 3, ink, pit === touched ? 4 : 2);
    if (pit === last) ring(x, y, size + 3, pop, 4);
    const many = pits![pit];
    for (let i = 0; i < many; i++) {
      const at = place(i, many);
      seed(x + at.x, y + at.y, at.turn);
    }
    // How many, on the outer side of each pit, for whoever counts.
    const out = (pit - seat * 6 + 12) % 12 < 6 ? 1 : -1;
    text(String(many), tall ? mx + out * (bw / 2 + 14) : x, tall ? y + 5 : my + out * (bh / 2 + 15) + 5, 14, dim, 'center');
  });
  if (board.from !== null && still() && !board.over) disc(seen[board.from].x, seen[board.from].y, 4, pop);

  // Each one above or below the board, on the side they sit on.
  const [yours, theirs] = [people[seat], people[seat === 0 ? 1 : 0]];
  const room = tall ? 0 : 22;
  const spots = [
    { it: theirs, side: seat === 0 ? 1 : 0, y: my - bh / 2 - 14 - room },
    { it: yours, side: seat, y: my + bh / 2 + 12 + 18 * zwo.letters + room },
  ] as const;
  const wide = Math.max(bw - 16, Math.min(innerWidth - 40, 280));
  for (const { it, side, y } of spots) {
    pen.globalAlpha = it.away ? 0.45 : 1;
    disc(mx - wide / 2 + 6, y - 6, 6, it.color);
    text(it.name.slice(0, 14) + (it.wins ? ` · ${it.wins}` : ''), mx - wide / 2 + 20, y, 17, ink, 'left');
    text(String(taken[side]), mx + wide / 2 - 24, y + 1, 24, ink, 'right');
    seed(mx + wide / 2 - 8, y - 7, 0.4, 0.55 * (30 / size));
    pen.globalAlpha = 1;
  }

  // What is in the air, over everything.
  for (const { from, to, many, store, at, long } of flights) {
    const t = Math.min(1, Math.max(0, (now - at) / long));
    if (!t) {
      // Not off yet: still in the pit that was emptied.
      if (!store) seed(seen[from].x + place(to as number, 9).x, seen[from].y + place(to as number, 9).y, 1);
      continue;
    }
    const spot = store ? spots.find((s) => s.side === to)! : null;
    const end = spot ? { x: mx + wide / 2 - 8, y: spot.y - 7 } : seen[to];
    const ease = t * t * (3 - 2 * t);
    const x = seen[from].x + (end.x - seen[from].x) * ease;
    const y = seen[from].y + (end.y - seen[from].y) * ease - Math.sin(t * Math.PI) * size * (store ? 1.4 : 0.9);
    for (let i = 0; i < many; i++) seed(x + place(i, many).x * 0.7, y + place(i, many).y * 0.7, t * 5 + i);
  }
}

function text(words: string, x: number, y: number, px: number, colour: string, align: CanvasTextAlign) {
  pen.font = `650 ${px * Math.min(1.5, zwo.letters)}px system-ui, sans-serif`;
  pen.fillStyle = colour;
  pen.textAlign = align;
  pen.fillText(words, x, y);
}
function disc(x: number, y: number, r: number, colour: string) {
  oval(x, y, r, r, colour);
}
function oval(x: number, y: number, rx: number, ry: number, colour: string) {
  pen.fillStyle = colour;
  pen.beginPath();
  pen.ellipse(x, y, rx, ry, 0, 0, 7);
  pen.fill();
}
function ring(x: number, y: number, r: number, colour: string, thick: number) {
  pen.strokeStyle = colour;
  pen.lineWidth = thick;
  pen.beginPath();
  pen.arc(x, y, r, 0, 7);
  pen.stroke();
}
function diamond(x: number, y: number, r: number) {
  pen.beginPath();
  for (const [dx, dy] of [
    [0, -r],
    [r, 0],
    [0, r],
    [-r, 0],
  ])
    pen.lineTo(x + dx, y + dy);
  pen.fill();
}
function slab(x: number, y: number, w: number, h: number, r: number) {
  pen.beginPath();
  pen.arc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  pen.arc(x + w - r, y + r, r, Math.PI * 1.5, 0);
  pen.arc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  pen.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  pen.fill();
}
