/**
 * A canvas for small 2D games and drawings. The drawing is the one of the web that
 * everybody knows (`fillRect`, `arc`, `drawImage`, …), and the phone does it with
 * its graphics card: here it only becomes a list of numbers.
 */
import { app as line, log, say, tell } from './runtime/app';
import { here } from './runtime/here';
import type { Component } from './runtime/tree';
import { handlerOf } from './runtime/tree';
import type { Style } from './ui';

export type Picture = { readonly name: string; readonly width: number; readonly height: number };

/** A picture of `resources/`, ready to be drawn. */
export function image(name: string): Picture {
  const size = here.files[name];
  if (!size) log('warn', `There is no picture "${name}" in resources/.`);
  return { name, width: size?.[0] ?? 0, height: size?.[1] ?? 0 };
}

export type Sound = { play(options?: { volume?: number; rate?: number; loop?: boolean }): void; stop(): void };
/** A sound of `resources/`, or one that `mic.record()` gave. */
export function sound(name: string): Sound {
  if (!name.startsWith('kept:') && !here.files[name]) log('warn', `There is no sound "${name}" in resources/.`);
  return { play: (options = {}) => tell('sound', 'play', name, options), stop: () => tell('sound', 'stop', name) };
}

export type Touch = { kind: 'down' | 'move' | 'up' | 'cancel'; /** Which finger. */ id: number; x: number; y: number };
export type Frame = {
  /** Seconds since the frame before: at most 0.05, so that nothing jumps after a pause. */
  dt: number;
  /** Seconds since the first one. */
  time: number;
  width: number;
  height: number;
};

/** Draws many times a second, while it is on the screen. */
export const Canvas = 'Canvas' as unknown as Component<{
  onFrame: (ctx: Context2D, frame: Frame) => void;
  onTouch?: (touch: Touch) => void;
  /** Stands still, which saves battery. It is drawn once more each time that the component around it is. */
  paused?: boolean;
  /** What a screen reader says of it. */
  label?: string;
  style?: Style;
  key?: string | number;
}>;

export type Gradient = { addColorStop(at: number, color: string): void };

/** What each number at the head of a command means. mobile/data/mods/canvas.ts reads them. @internal */
export const DO = {
  save: 1, restore: 2, translate: 3, rotate: 4, scale: 5, alpha: 6, fillColor: 7, strokeColor: 8, lineWidth: 9, lineCap: 10, lineJoin: 11,
  fillRect: 12, strokeRect: 13, clearRect: 14, begin: 20, move: 21, line: 22, quad: 23, cubic: 24, arc: 25, close: 26, rect: 27, roundRect: 28, ellipse: 29,
  fill: 30, stroke: 31, clip: 32, image: 40, text: 41, fillLinear: 50, fillRadial: 51, strokeLinear: 52, strokeRadial: 53, blend: 60, shadow: 61,
} as const;

const NUMBERS_MOST = 1 << 17;
let out = new Float32Array(1 << 12);
let n = 0;
let full = false;
function put(...v: number[]): void {
  if (n + v.length > out.length) {
    if (out.length >= NUMBERS_MOST) {
      if (!full) log('warn', 'This frame has too much in it, and the end of it was left out. Draw less, or draw pictures instead of many small pieces.');
      full = true;
      return;
    }
    const more = new Float32Array(out.length * 2);
    more.set(out);
    out = more;
  }
  for (let i = 0; i < v.length; i++) out[n++] = v[i];
}

const colors = new Map<string, [number, number, number, number]>();
function rgba(color: string): [number, number, number, number] {
  const key = String(color);
  let c = colors.get(key);
  if (c) return c;
  const [name, share] = key.split('/');
  const theme = (here.look.colors as Record<string, string>)[name];
  c = read(theme ?? name) ?? [0, 0, 0, 1];
  if (share !== undefined) c = [c[0], c[1], c[2], (c[3] * Math.min(100, Math.max(0, Number(share) || 0))) / 100];
  if (colors.size > 500) colors.clear();
  colors.set(key, c);
  return c;
}
/** The theme changed: the names mean other colours now. @internal */
export const forgetColors = (): void => colors.clear();

const NAMES: Record<string, string> = { black: '#000000', white: '#ffffff', red: '#ff0000', green: '#008000', blue: '#0000ff', yellow: '#ffff00', orange: '#ffa500', purple: '#800080', pink: '#ffc0cb', gray: '#808080', grey: '#808080', transparent: '#00000000' };
function read(text: string): [number, number, number, number] | null {
  const t = NAMES[text] ?? text;
  const hex = /^#([0-9a-f]{3,8})$/i.exec(t)?.[1];
  if (hex) {
    const long = hex.length < 6 ? [...hex].map((d) => d + d).join('') : hex;
    const at = (i: number) => parseInt(long.slice(i, i + 2), 16);
    return [at(0), at(2), at(4), long.length === 8 ? at(6) / 255 : 1];
  }
  const parts = /^rgba?\(([^)]+)\)$/i.exec(t)?.[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat);
  if (parts && parts.length >= 3 && parts.every(Number.isFinite)) return [parts[0], parts[1], parts[2], parts[3] ?? 1];
  log('warn', `"${text}" is not a colour. Use a name of the theme, #rrggbb or rgba().`);
  return null;
}

class Fill implements Gradient {
  stops: number[] = [];
  constructor(
    readonly radial: boolean,
    readonly at: number[],
  ) {}
  addColorStop(at: number, color: string): void {
    if (this.stops.length < 16 * 5) this.stops.push(Math.min(1, Math.max(0, at)), ...rgba(color));
  }
}

// Words are sent once, and drawn by number.
const texts = new Map<string, number>();
let fresh: [number, string][] = [];
function wordOf(text: string): number {
  let id = texts.get(text);
  if (id === undefined) {
    if (texts.size >= 2000) texts.clear();
    texts.set(text, (id = texts.size + 1));
    fresh.push([id, text.slice(0, 500)]);
  }
  return id;
}

const CAPS = ['butt', 'round', 'square'];
const JOINS = ['miter', 'round', 'bevel'];
const ALIGN = ['left', 'center', 'right'];
const BASE = ['alphabetic', 'top', 'middle', 'bottom'];
const BLENDS = ['source-over', 'lighter', 'multiply', 'screen', 'destination-out', 'overlay'];
const WEIGHT: Record<string, number> = { normal: 400, bold: 700, lighter: 300, bolder: 800 };
const indexOf = (list: string[], v: string) => Math.max(0, list.indexOf(v));

type Looks = { fillStyle: string | Gradient; strokeStyle: string | Gradient; lineWidth: number; globalAlpha: number; font: string; textAlign: 'left' | 'center' | 'right'; textBaseline: 'alphabetic' | 'top' | 'middle' | 'bottom' };

/** The drawing of the web, without what a small game does not need. */
export class Context2D {
  private looks: Looks = { fillStyle: '#000000', strokeStyle: '#000000', lineWidth: 1, globalAlpha: 1, font: '16px sans-serif', textAlign: 'left', textBaseline: 'alphabetic' };
  private kept: Looks[] = [];
  private size = 16;
  private weight = 400;

  constructor(readonly canvas: { width: number; height: number }) {}

  /** Not for creators: every frame begins clean. */
  begin(): void {
    this.looks = { fillStyle: '#000000', strokeStyle: '#000000', lineWidth: 1, globalAlpha: 1, font: '16px sans-serif', textAlign: 'left', textBaseline: 'alphabetic' };
    this.kept = [];
    this.size = 16;
    this.weight = 400;
  }

  get fillStyle(): string | Gradient { return this.looks.fillStyle; }
  set fillStyle(v: string | Gradient) {
    if (v === this.looks.fillStyle && typeof v === 'string') return;
    this.looks.fillStyle = v;
    this.paint(v, DO.fillColor, DO.fillLinear, DO.fillRadial);
  }
  get strokeStyle(): string | Gradient { return this.looks.strokeStyle; }
  set strokeStyle(v: string | Gradient) {
    if (v === this.looks.strokeStyle && typeof v === 'string') return;
    this.looks.strokeStyle = v;
    this.paint(v, DO.strokeColor, DO.strokeLinear, DO.strokeRadial);
  }
  private paint(v: string | Gradient, color: number, linear: number, radial: number): void {
    if (v instanceof Fill) put(v.radial ? radial : linear, ...v.at, v.stops.length / 5, ...v.stops);
    else put(color, ...rgba(v as string));
  }
  get lineWidth(): number { return this.looks.lineWidth; }
  set lineWidth(v: number) { put(DO.lineWidth, (this.looks.lineWidth = v)); }
  get globalAlpha(): number { return this.looks.globalAlpha; }
  set globalAlpha(v: number) { put(DO.alpha, (this.looks.globalAlpha = Math.min(1, Math.max(0, v)))); }
  set lineCap(v: 'butt' | 'round' | 'square') { put(DO.lineCap, indexOf(CAPS, v)); }
  set lineJoin(v: 'miter' | 'round' | 'bevel') { put(DO.lineJoin, indexOf(JOINS, v)); }
  set globalCompositeOperation(v: 'source-over' | 'lighter' | 'multiply' | 'screen' | 'destination-out' | 'overlay') { put(DO.blend, indexOf(BLENDS, v)); }
  /** Like `bold 24px sans-serif`. The letters are the ones of the app: only the size and the weight count. */
  get font(): string { return this.looks.font; }
  set font(v: string) {
    this.looks.font = v;
    this.size = Number(/(\d+(?:\.\d+)?)px/.exec(v)?.[1]) || this.size;
    const w = /\b(normal|bold|bolder|lighter|[1-9]00)\b/.exec(v)?.[1];
    this.weight = w ? (WEIGHT[w] ?? Number(w)) : 400;
  }
  get textAlign() { return this.looks.textAlign; }
  set textAlign(v: Looks['textAlign']) { this.looks.textAlign = v; }
  get textBaseline() { return this.looks.textBaseline; }
  set textBaseline(v: Looks['textBaseline']) { this.looks.textBaseline = v; }
  /** A soft shadow under what is drawn next. `null` takes it away. */
  setShadow(shadow: { color: string; blur: number; x?: number; y?: number } | null): void {
    put(DO.shadow, ...(shadow ? [...rgba(shadow.color), shadow.blur, shadow.x ?? 0, shadow.y ?? 0] : [0, 0, 0, 0, 0, 0, 0]));
  }

  save(): void {
    this.kept.push({ ...this.looks });
    put(DO.save);
  }
  restore(): void {
    const was = this.kept.pop();
    if (!was) return;
    this.looks = was;
    this.font = was.font;
    put(DO.restore);
  }
  translate(x: number, y: number): void { put(DO.translate, x, y); }
  rotate(angle: number): void { put(DO.rotate, angle); }
  scale(x: number, y: number): void { put(DO.scale, x, y); }

  fillRect(x: number, y: number, w: number, h: number): void { put(DO.fillRect, x, y, w, h); }
  strokeRect(x: number, y: number, w: number, h: number): void { put(DO.strokeRect, x, y, w, h); }
  clearRect(x: number, y: number, w: number, h: number): void { put(DO.clearRect, x, y, w, h); }

  beginPath(): void { put(DO.begin); }
  moveTo(x: number, y: number): void { put(DO.move, x, y); }
  lineTo(x: number, y: number): void { put(DO.line, x, y); }
  quadraticCurveTo(cx: number, cy: number, x: number, y: number): void { put(DO.quad, cx, cy, x, y); }
  bezierCurveTo(ax: number, ay: number, bx: number, by: number, x: number, y: number): void { put(DO.cubic, ax, ay, bx, by, x, y); }
  arc(x: number, y: number, r: number, from: number, to: number, back = false): void { put(DO.arc, x, y, r, from, to, back ? 1 : 0); }
  ellipse(x: number, y: number, rx: number, ry: number, turn: number, from: number, to: number, back = false): void { put(DO.ellipse, x, y, rx, ry, turn, from, to, back ? 1 : 0); }
  rect(x: number, y: number, w: number, h: number): void { put(DO.rect, x, y, w, h); }
  roundRect(x: number, y: number, w: number, h: number, r = 0): void { put(DO.roundRect, x, y, w, h, r); }
  closePath(): void { put(DO.close); }
  fill(): void { put(DO.fill); }
  stroke(): void { put(DO.stroke); }
  clip(): void { put(DO.clip); }

  createLinearGradient(x0: number, y0: number, x1: number, y1: number): Gradient { return new Fill(false, [x0, y0, x1, y1]); }
  createRadialGradient(x0: number, y0: number, r0: number, x: number, y: number, r: number): Gradient { return new Fill(true, [x0, y0, r0, x, y, r]); }

  drawImage(it: Picture, x: number, y: number): void;
  drawImage(it: Picture, x: number, y: number, w: number, h: number): void;
  drawImage(it: Picture, sx: number, sy: number, sw: number, sh: number, x: number, y: number, w: number, h: number): void;
  drawImage(it: Picture, ...a: number[]): void {
    const [sx, sy, sw, sh, x, y, w, h] = a.length > 4 ? a : [0, 0, it.width, it.height, a[0], a[1], a[2] ?? it.width, a[3] ?? it.height];
    put(DO.image, wordOf(it.name), sx, sy, sw, sh, x, y, w, h);
  }
  fillText(text: string, x: number, y: number, most = 0): void {
    put(DO.text, wordOf(String(text)), x, y, this.size, this.weight, indexOf(ALIGN, this.looks.textAlign), indexOf(BASE, this.looks.textBaseline), most);
  }
  /** Close to how wide it will be. To centre words, `textAlign = 'center'` is exact. */
  measureText(text: string): { width: number } {
    let w = 0;
    for (const c of String(text)) w += /[ilj.,:;'|! ]/.test(c) ? 0.28 : /[mwMW@]/.test(c) ? 0.86 : /[A-Z0-9]/.test(c) ? 0.64 : c.charCodeAt(0) > 0x2e80 ? 1 : 0.54;
    return { width: w * this.size * (this.weight >= 600 ? 1.05 : 1) };
  }
}

type Board = { ctx: Context2D; first: number; last: number; size: { width: number; height: number } };
const boards = new Map<number, Board>();

/** The app says how much room a canvas has. @internal */
export function sized(node: number, width: number, height: number): void {
  const b = boards.get(node);
  if (b) Object.assign(b.size, { width, height });
  else {
    const size = { width, height };
    boards.set(node, { ctx: new Context2D(size), first: -1, last: -1, size });
  }
}
/** @internal */
export const dropped = (node: number): void => void boards.delete(node);

/** One picture. The engine asks, and takes the numbers. @internal */
export function draw(node: number, time: number): Float32Array | null {
  const b = boards.get(node);
  const f = handlerOf(node, 'onFrame');
  if (!b || !f) return null;
  if (b.first < 0) b.first = b.last = time;
  const frame: Frame = { dt: Math.min(0.05, Math.max(0, time - b.last)), time: time - b.first, ...b.size };
  b.last = time;
  n = 0;
  full = false;
  b.ctx.begin();
  try {
    (f as (ctx: Context2D, frame: Frame) => void)(b.ctx, frame);
  } catch (e) {
    log('error', e);
  }
  if (fresh.length) {
    say({ t: 'words', list: fresh });
    fresh = [];
  }
  return out.subarray(0, n);
}

/** Now, in milliseconds, for measuring. */
export const now = (): number => line.now();
