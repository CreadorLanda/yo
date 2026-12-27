/**
 * What a canvas of a mod draws, read from the list of numbers that its engine gives
 * for each picture (`DO` in sdk/mod/src/game.ts). It does not draw: it holds a pen,
 * which on a phone is Skia's and in a browser is the page's own. Pure.
 *
 * The numbers are somebody else's. One that is not a number ends the picture, and
 * the counts keep it short.
 */
export type RGBA = readonly [r: number, g: number, b: number, a: number];
export type Stops = { at: number; color: RGBA }[];
type Circle = { at: readonly [number, number]; r: number };
export type Ink = RGBA | { from: readonly [number, number]; to: readonly [number, number]; stops: Stops } | { inner: Circle; outer: Circle; stops: Stops };

export type Pen = {
  save(): void;
  restore(): void;
  translate(x: number, y: number): void;
  rotate(radians: number): void;
  scale(x: number, y: number): void;
  fillInk(ink: Ink): void;
  strokeInk(ink: Ink): void;
  alpha(a: number): void;
  lineWidth(w: number): void;
  lineCap(cap: 0 | 1 | 2): void;
  lineJoin(join: 0 | 1 | 2): void;
  /** 0 over, 1 lighter, 2 multiply, 3 screen, 4 rubs out, 5 overlay. */
  blend(mode: number): void;
  shadow(color: RGBA | null, blur: number, x: number, y: number): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  strokeRect(x: number, y: number, w: number, h: number): void;
  clearRect(x: number, y: number, w: number, h: number): void;
  begin(): void;
  move(x: number, y: number): void;
  line(x: number, y: number): void;
  quad(cx: number, cy: number, x: number, y: number): void;
  cubic(ax: number, ay: number, bx: number, by: number, x: number, y: number): void;
  ellipse(x: number, y: number, rx: number, ry: number, turn: number, from: number, to: number, back: boolean): void;
  rect(x: number, y: number, w: number, h: number, r: number): void;
  close(): void;
  fill(): void;
  stroke(): void;
  clip(): void;
  image(name: string, sx: number, sy: number, sw: number, sh: number, x: number, y: number, w: number, h: number): void;
  text(words: string, x: number, y: number, size: number, weight: number, align: 0 | 1 | 2, base: 0 | 1 | 2 | 3, most: number): void;
};

/** How many numbers follow each command. The gradients say it themselves. */
const TAKES: Record<number, number> = {
  1: 0, 2: 0, 3: 2, 4: 1, 5: 2, 6: 1, 7: 4, 8: 4, 9: 1, 10: 1, 11: 1, 12: 4, 13: 4, 14: 4,
  20: 0, 21: 2, 22: 2, 23: 4, 24: 6, 25: 6, 26: 0, 27: 4, 28: 5, 29: 8, 30: 0, 31: 0, 32: 0, 40: 9, 41: 8, 60: 1, 61: 7,
};
/** Saved and never given back: past this a phone would run out. */
const SAVED_MOST = 200;
const FAR = 1e6;
/** What the runtime lets a picture have (sdk/mod/src/game.ts). More than this is not of the runtime. */
export const NUMBERS_MOST = 1 << 17;

const clampByte = (v: number) => Math.min(255, Math.max(0, v));
const clamp1 = (v: number) => Math.min(1, Math.max(0, v));
const color = (r: number, g: number, b: number, a: number): RGBA => [clampByte(r), clampByte(g), clampByte(b), clamp1(a)];

/** One picture may take this long of the app, and this many letters. What is left of it is not drawn. */
const TAKES_MOST = 60;
const LETTERS_MOST = 20_000;

/** Draws a picture. `word` gives the words and the names of the pictures, which come by number. */
export function play(numbers: Float32Array, pen: Pen, word: (id: number) => string | undefined): void {
  let i = 0;
  let saved = 0;
  const n = numbers.length;
  if (n > NUMBERS_MOST) return;
  const end = performance.now() + TAKES_MOST;
  let letters = 0;
  for (let done = 1; i < n; done++) {
    if (done % 64 === 0 && performance.now() > end) break;
    const what = numbers[i++];
    if (what >= 50 && what <= 53) {
      const line = what % 2 === 0;
      // Two points, or two circles.
      const size = line ? 4 : 6;
      const count = numbers[i + size];
      if (!(count >= 0 && count <= 16) || i + size + 1 + count * 5 > n) break;
      const places = [...numbers.subarray(i, i + size)];
      const stops: Stops = [];
      for (let k = 0; k < count; k++) {
        const at = i + size + 1 + k * 5;
        stops.push({ at: clamp1(numbers[at]), color: color(numbers[at + 1], numbers[at + 2], numbers[at + 3], numbers[at + 4]) });
      }
      i += size + 1 + count * 5;
      if (stops.length < 2 || !places.every((v) => Math.abs(v) < FAR)) continue;
      stops.sort((x, y) => x.at - y.at);
      const [a, b, c, d, e, f] = places;
      const ink: Ink = line ? { from: [a, b], to: [c, d], stops } : { inner: { at: [a, b], r: Math.max(0, c) }, outer: { at: [d, e], r: Math.max(0.01, f) }, stops };
      if (what <= 51) pen.fillInk(ink);
      else pen.strokeInk(ink);
      continue;
    }
    const takes = TAKES[what];
    if (takes === undefined || i + takes > n) break;
    const at = i;
    i += takes;
    let fine = true;
    for (let k = at; k < i; k++) if (!(Math.abs(numbers[k]) < FAR)) fine = false;
    // A place that is not a number is a mistake of the game: that piece is not drawn, and the next ones are.
    if (!fine) continue;
    const v = (k: number) => numbers[at + k];
    switch (what) {
      case 1:
        if (++saved <= SAVED_MOST) pen.save();
        break;
      case 2:
        if (saved > 0 && saved-- <= SAVED_MOST) pen.restore();
        break;
      case 3: pen.translate(v(0), v(1)); break;
      case 4: pen.rotate(v(0)); break;
      case 5: pen.scale(v(0), v(1)); break;
      case 6: pen.alpha(clamp1(v(0))); break;
      case 7: pen.fillInk(color(v(0), v(1), v(2), v(3))); break;
      case 8: pen.strokeInk(color(v(0), v(1), v(2), v(3))); break;
      case 9: pen.lineWidth(Math.max(0, v(0))); break;
      case 10: pen.lineCap(Math.round(Math.min(2, Math.max(0, v(0)))) as 0); break;
      case 11: pen.lineJoin(Math.round(Math.min(2, Math.max(0, v(0)))) as 0); break;
      case 12: pen.fillRect(v(0), v(1), v(2), v(3)); break;
      case 13: pen.strokeRect(v(0), v(1), v(2), v(3)); break;
      case 14: pen.clearRect(v(0), v(1), v(2), v(3)); break;
      case 20: pen.begin(); break;
      case 21: pen.move(v(0), v(1)); break;
      case 22: pen.line(v(0), v(1)); break;
      case 23: pen.quad(v(0), v(1), v(2), v(3)); break;
      case 24: pen.cubic(v(0), v(1), v(2), v(3), v(4), v(5)); break;
      case 25: if (v(2) >= 0) pen.ellipse(v(0), v(1), v(2), v(2), 0, v(3), v(4), v(5) === 1); break;
      case 26: pen.close(); break;
      case 27: pen.rect(v(0), v(1), v(2), v(3), 0); break;
      case 28: pen.rect(v(0), v(1), v(2), v(3), Math.max(0, v(4))); break;
      case 29: if (v(2) >= 0 && v(3) >= 0) pen.ellipse(v(0), v(1), v(2), v(3), v(4), v(5), v(6), v(7) === 1); break;
      case 30: pen.fill(); break;
      case 31: pen.stroke(); break;
      case 32: pen.clip(); break;
      case 40: {
        const name = word(v(0));
        if (name && v(3) > 0 && v(4) > 0) pen.image(name, v(1), v(2), v(3), v(4), v(5), v(6), v(7), v(8));
        break;
      }
      case 41: {
        const words = word(v(0));
        letters += words?.length ?? 0;
        if (words && letters <= LETTERS_MOST) pen.text(words, v(1), v(2), Math.min(400, Math.max(1, v(3))), v(4), Math.round(Math.min(2, Math.max(0, v(5)))) as 0, Math.round(Math.min(3, Math.max(0, v(6)))) as 0, Math.max(0, v(7)));
        break;
      }
      case 60: pen.blend(v(0)); break;
      case 61: pen.shadow(v(3) > 0 ? color(v(0), v(1), v(2), v(3)) : null, Math.min(64, Math.max(0, v(4))), v(5), v(6)); break;
    }
  }
  for (; saved > 0; saved--) if (saved <= SAVED_MOST) pen.restore();
}
