import type { ComposeEffect } from '@/data/api/compose';

/**
 * How an effect of the camera moves: where everything is at each moment.
 *
 * The numbers are the ones the server gets (`effect` in POST /media/compose),
 * and the preview over the lens and in the editor is moved by the same ones,
 * so what the person reacts to is what ends in the video. Places are fractions
 * of the video's own frame, times milliseconds from its start.
 */

/** Milliseconds and value, in order. */
export type Track = readonly (readonly [number, number])[];

/** Everything about an effect but its pictures, which are uploaded. */
export type EffectPlan = Omit<ComposeEffect, 'sheets'> & { durationMs: number };

/**
 * A track at a moment: still before the first key and after the last, easing
 * in and out between them. The server's expression is the same curve
 * (videoprep `Track.expr`).
 */
export function trackAt(track: Track, ms: number): number {
  'worklet';
  if (track.length === 0) return 0;
  if (ms <= track[0][0]) return track[0][1];
  for (let i = 1; i < track.length; i++) {
    const [at, to] = track[i];
    if (ms < at) {
      const [from, was] = track[i - 1];
      const u = (ms - from) / (at - from);
      return was + (to - was) * u * u * (3 - 2 * u);
    }
  }
  return track[track.length - 1][1];
}

/** How visible a layer is at a moment. */
export function shownAt(layer: { from_ms: number; fade_ms: number }, ms: number): number {
  'worklet';
  if (layer.from_ms <= 0 && layer.fade_ms <= 0) return 1;
  if (ms < layer.from_ms) return 0;
  return layer.fade_ms <= 0 ? 1 : Math.min(1, (ms - layer.from_ms) / layer.fade_ms);
}

/**
 * The drawing's measures, in a frame 720 wide. What people see stays inside
 * the middle four fifths of the width: a tall phone cuts the sides of a video
 * that fills it, and the camera closing in cuts them again.
 */
export const EFFECT_GRID = {
  frame: 720,
  /** The line and its stops. */
  line: 136,
  node: 30,
  gap: 330,
  /** The ring each stop comes to rest in, and how far down the frame it is. */
  ring: 44,
  ringBox: 112,
  ringAt: 0.4,
  /** The sheet the line is on starts here and is this wide. */
  left: 64,
  width: 456,
  /** Room above the first stop and below the last. */
  end: 60,
  /** One answer: how much room it has above and below its stop. */
  answerAbove: 48,
  answerHeight: 204,
  /** Where words begin, and where they end at the latest. */
  words: 186,
  wordsEnd: 480,
  /** What came out, all together, at the end. */
  cardWidth: 560,
  cardTop: 104,
  cardRow: 56,
  cardBottom: 28,
  /** Between pictures on the same sheet, so none bleeds into the next. */
  between: 8,
} as const;

const G = EFFECT_GRID;

/** Milliseconds. */
const START = 700;
const TRAVEL = 1100;
/** From one stop to the next, the travel included. */
const EVERY = 3200;
const CLOSER = 420;
const ANSWER_AFTER = 380;
const STAY = 2000;
const CARD_STAYS = 3200;
const FADE = 220;

const ZOOM = 1.45;
const DARK = 0.45;
const CARD_DARK = 0.5;

export function cardHeight(rows: number): number {
  return G.cardTop + rows * G.cardRow + G.cardBottom;
}

/** Where each picture is on the two sheets, in the same measure as the frame. */
export function sheetLayout(rows: number) {
  const answers = rows * G.answerHeight;
  const ring = answers + G.between;
  const card = ring + G.ringBox + G.between;
  return {
    line: { width: G.width, height: G.end * 2 + (rows - 1) * G.gap },
    /** The answers one below the other, then the ring, then the card. */
    parts: { width: G.cardWidth, height: card + cardHeight(rows), ring, card },
  };
}

export function effectDurationMs(rows: number): number {
  return START + TRAVEL + (rows - 1) * EVERY + STAY + CLOSER + CARD_STAYS;
}

/** An effect is made for the shape the camera films in, 9:16. */
export const EFFECT_TALL = 16 / 9;

export function planEffect(rows: number): EffectPlan {
  const high = G.frame * EFFECT_TALL;
  const x = (v: number) => v / G.frame;
  const y = (v: number) => v / high;
  const sheets = sheetLayout(rows);
  const arrives = (i: number) => START + TRAVEL + i * EVERY;
  const over = arrives(rows - 1) + STAY;

  // How far down the first stop is. The line starts below the ring, stops
  // once for each question, and at the end leaves through the top.
  const first: [number, number][] = [[START, G.ringAt + y(G.gap)]];
  for (let i = 0; i < rows; i++) {
    const at = G.ringAt - y(i * G.gap);
    if (i > 0) first.push([arrives(i) - TRAVEL, first[first.length - 1][1]]);
    first.push([arrives(i), at]);
  }
  const leaves = over + CLOSER / 2;
  const last = first[first.length - 1][1];
  first.push([leaves, last], [leaves + 900, last - G.ringAt - y(G.answerHeight)]);
  const moved = (by: number): [number, number][] => first.map(([at, v]) => [at, v + by]);

  const camera = (near: number, far: number, end: number): [number, number][] => {
    const keys: [number, number][] = [];
    for (let i = 0; i < rows; i++) {
      const at = arrives(i) - 60;
      keys.push([at, far], [at + CLOSER, near]);
      const away = i === rows - 1 ? over : arrives(i) + STAY;
      keys.push([away, near], [away + CLOSER, i === rows - 1 ? end : far]);
    }
    return keys;
  };

  const whole = { x: 0, y: 0, w: 1, h: 1 };
  const part = (left: number, top: number, w: number, h: number) => ({
    x: left / sheets.parts.width,
    y: top / sheets.parts.height,
    w: w / sheets.parts.width,
    h: h / sheets.parts.height,
  });
  const round = (keys: [number, number][]): [number, number][] => keys.map(([at, v]) => [Math.round(at), Math.round(v * 1e5) / 1e5]);
  const card = cardHeight(rows);
  return {
    durationMs: effectDurationMs(rows),
    zoom: round(camera(ZOOM, 1, 1)),
    dim: round(camera(DARK, 0, CARD_DARK)),
    // Towards the line, so that its words come to the middle.
    focus: { x: 0.16, y: G.ringAt + y(30) },
    layers: [
      { sheet: 0, x: x(G.left), w: x(G.width), h: y(sheets.line.height), y: round(moved(y(-G.end))), crop: whole, from_ms: 0, fade_ms: 0 },
      ...Array.from({ length: rows }, (_, i) => ({
        sheet: 1,
        x: x(G.left),
        w: x(G.width),
        h: y(G.answerHeight),
        y: round(moved(y(i * G.gap - G.answerAbove))),
        crop: part(0, i * G.answerHeight, G.width, G.answerHeight),
        from_ms: arrives(i) + ANSWER_AFTER,
        fade_ms: FADE,
      })),
      {
        sheet: 1,
        x: x(G.line - G.ringBox / 2),
        w: x(G.ringBox),
        h: y(G.ringBox),
        y: round([
          [leaves, G.ringAt - y(G.ringBox / 2)],
          [leaves + 900, -y(G.ringBox + 20)],
        ]),
        crop: part(0, sheets.parts.ring, G.ringBox, G.ringBox),
        from_ms: 0,
        fade_ms: 0,
      },
      {
        sheet: 1,
        x: x((G.frame - G.cardWidth) / 2),
        w: x(G.cardWidth),
        h: y(card),
        y: round([
          [leaves + 500, 0.57 - y(card / 2) + 0.04],
          [leaves + 1000, 0.57 - y(card / 2)],
        ]),
        crop: part(0, sheets.parts.card, G.cardWidth, card),
        from_ms: Math.round(leaves + 500),
        fade_ms: 300,
      },
    ],
  };
}

/** The same effect seen from `ms` on, for a clip whose start was cut. */
export function effectFrom(plan: EffectPlan, ms: number): EffectPlan {
  if (ms === 0) return plan;
  const back = (keys: [number, number][]): [number, number][] => keys.map(([at, v]) => [at - ms, v]);
  return {
    ...plan,
    durationMs: plan.durationMs - ms,
    zoom: back(plan.zoom),
    dim: back(plan.dim),
    layers: plan.layers.map((l) => ({
      ...l,
      y: back(l.y),
      // One that was always there stays so.
      from_ms: l.from_ms === 0 && l.fade_ms === 0 ? 0 : l.from_ms - ms,
    })),
  };
}
