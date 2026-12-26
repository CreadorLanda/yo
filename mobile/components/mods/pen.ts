import {
  BlendMode, BlurStyle, ClipOp, FilterMode, matchFont, MipmapMode, PaintStyle, Skia, StrokeCap, StrokeJoin, TileMode,
  type SkCanvas, type SkFont, type SkImage, type SkPaint, type SkParagraph, type SkPath,
} from '@shopify/react-native-skia';

import type { Ink, Pen, RGBA } from '@/data/mods/canvas';

const CAPS = [StrokeCap.Butt, StrokeCap.Round, StrokeCap.Square];
const JOINS = [StrokeJoin.Miter, StrokeJoin.Round, StrokeJoin.Bevel];
const BLENDS = [BlendMode.SrcOver, BlendMode.Plus, BlendMode.Multiply, BlendMode.Screen, BlendMode.DstOut, BlendMode.Overlay];
/** Only to measure with. */
const letters = Skia.Paint();
const skColor = ([r, g, b, a]: RGBA) => Float32Array.of(r / 255, g / 255, b / 255, a);

/** One size and weight of the letters of the phone. Making one is slow, so they are kept. */
const fonts = new Map<string, SkFont>();
function fontOf(size: number, weight: number): SkFont {
  const key = `${size}:${weight}`;
  let font = fonts.get(key);
  if (!font) {
    if (fonts.size > 60) fonts.clear();
    font = matchFont({ fontSize: size, fontWeight: String(Math.min(900, Math.max(100, Math.round(weight / 100) * 100))) as '400' });
    fonts.set(key, font);
  }
  return font;
}

/** Moving, turning and sizing, as `[a c e; b d f]` in the order of the web. */
type Matrix = readonly [a: number, b: number, c: number, d: number, e: number, f: number];
const STILL: Matrix = [1, 0, 0, 1, 0, 0];
/** First `n`, and then `m`. */
const times = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];
/** Null when it made everything flat: there is no way back from that. */
function back(m: Matrix): Matrix | null {
  const det = m[0] * m[3] - m[1] * m[2];
  if (Math.abs(det) < 1e-9) return null;
  return [m[3] / det, -m[1] / det, -m[2] / det, m[0] / det, (m[2] * m[5] - m[3] * m[4]) / det, (m[1] * m[4] - m[0] * m[5]) / det];
}
const skMatrix = (m: Matrix) => [m[0], m[2], m[4], m[1], m[3], m[5], 0, 0, 1];

/**
 * Words with something that the letters of the phone do not have, like an emoji: another face is found for it. That is
 * slow, and a game writes the same ones in each picture, so they are kept too. They hold what they were painted with, so
 * one with a gradient, a glow or a shadow is made each time.
 */
const PARAGRAPHS_MOST = 200;
const paragraphs = new Map<string, SkParagraph>();
function paragraphOf(words: string, size: number, weight: number, p: SkPaint, plain: boolean): SkParagraph {
  const key = !plain ? null : `${size}:${weight}:${p.getColor().join()}:${words}`;
  const was = key && paragraphs.get(key);
  if (was) return was;
  const it = Skia.ParagraphBuilder.Make().pushStyle({ fontSize: size, fontStyle: { weight } }, p).addText(words).build();
  it.layout(1e5);
  if (key) {
    if (paragraphs.size >= PARAGRAPHS_MOST) for (const old of [...paragraphs.keys()].slice(0, PARAGRAPHS_MOST / 4)) paragraphs.delete(old);
    paragraphs.set(key, it);
  }
  return it;
}

type State = { fill: SkPaint; stroke: SkPaint; /** The first of them has a gradient. */ shaded: boolean; blending: BlendMode; alpha: number; fillAlpha: number; strokeAlpha: number; shadow: { color: RGBA; blur: number; x: number; y: number } | null };

/**
 * Skia, held like the drawing of the web: a state that is saved and given back, one
 * path at a time, and an alpha over everything.
 */
export function skiaPen(canvas: SkCanvas, picture: (name: string) => SkImage | null): Pen {
  const paint = (style: PaintStyle): SkPaint => {
    const p = Skia.Paint();
    p.setAntiAlias(true);
    p.setStyle(style);
    p.setColor(Float32Array.of(0, 0, 0, 1));
    return p;
  };
  let s: State = { fill: paint(PaintStyle.Fill), stroke: paint(PaintStyle.Stroke), shaded: false, blending: BlendMode.SrcOver, alpha: 1, fillAlpha: 1, strokeAlpha: 1, shadow: null };
  const kept: { state: State; now: Matrix }[] = [];
  let path: SkPath = Skia.Path.Make();
  s.stroke.setStrokeWidth(1);

  // On the web a point of a path is where it was when it was added, whatever moves after it. Skia places all of them
  // when the path is drawn, so when something moves, those that are there are moved the other way.
  let now: Matrix = STILL;
  let owed: Matrix | null = null;
  const moved = (by: Matrix): void => {
    now = times(now, by);
    if (path.isEmpty()) return;
    const other = back(by);
    if (other) owed = owed ? times(other, owed) : other;
    else path = Skia.Path.Make();
  };
  const own = (): SkPath => {
    if (owed) path.transform(skMatrix(owed));
    owed = null;
    return path;
  };

  const ink = (p: SkPaint, it: Ink): number => {
    if ('stops' in it) {
      const colors = it.stops.map((x) => skColor(x.color));
      const at = it.stops.map((x) => x.at);
      p.setShader(
        'from' in it
          ? Skia.Shader.MakeLinearGradient({ x: it.from[0], y: it.from[1] }, { x: it.to[0], y: it.to[1] }, colors, at, TileMode.Clamp)
          : Skia.Shader.MakeTwoPointConicalGradient({ x: it.inner.at[0], y: it.inner.at[1] }, it.inner.r, { x: it.outer.at[0], y: it.outer.at[1] }, it.outer.r, colors, at, TileMode.Clamp),
      );
      p.setColor(Float32Array.of(0, 0, 0, 1));
      return 1;
    }
    p.setShader(null);
    p.setColor(skColor(it));
    return it[3];
  };
  const shaded = (draw: (p: SkPaint) => void, p: SkPaint, own: number) => {
    if (s.shadow) {
      const under = p.copy();
      under.setShader(null);
      under.setColor(skColor([s.shadow.color[0], s.shadow.color[1], s.shadow.color[2], s.shadow.color[3] * s.alpha * own]));
      if (s.shadow.blur) under.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, s.shadow.blur / 2, true));
      canvas.save();
      // It falls to the same side, however what throws it is turned.
      const way = back([now[0], now[1], now[2], now[3], 0, 0]) ?? STILL;
      canvas.translate(way[0] * s.shadow.x + way[2] * s.shadow.y, way[1] * s.shadow.x + way[3] * s.shadow.y);
      draw(under);
      canvas.restore();
    }
    p.setAlphaf(own * s.alpha);
    draw(p);
  };
  const filled = (draw: (p: SkPaint) => void) => shaded(draw, s.fill, s.fillAlpha);
  const stroked = (draw: (p: SkPaint) => void) => shaded(draw, s.stroke, s.strokeAlpha);

  return {
    save() {
      canvas.save();
      kept.push({ state: { ...s, fill: s.fill.copy(), stroke: s.stroke.copy() }, now });
    },
    restore() {
      const was = kept.pop();
      if (!was) return;
      canvas.restore();
      s = was.state;
      const by = back(now);
      if (by) moved(times(by, was.now));
      now = was.now;
    },
    translate(x, y) {
      canvas.translate(x, y);
      moved([1, 0, 0, 1, x, y]);
    },
    rotate(a) {
      canvas.rotate((a * 180) / Math.PI, 0, 0);
      moved([Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0]);
    },
    scale(x, y) {
      canvas.scale(x, y);
      moved([x, 0, 0, y, 0, 0]);
    },
    fillInk(it) {
      s.fillAlpha = ink(s.fill, it);
      s.shaded = 'stops' in it;
    },
    strokeInk: (it) => void (s.strokeAlpha = ink(s.stroke, it)),
    alpha: (a) => void (s.alpha = a),
    lineWidth: (w) => s.stroke.setStrokeWidth(w),
    lineCap: (cap) => s.stroke.setStrokeCap(CAPS[cap]),
    lineJoin: (join) => s.stroke.setStrokeJoin(JOINS[join]),
    blend(mode) {
      const m = BLENDS[mode] ?? BlendMode.SrcOver;
      s.blending = m;
      s.fill.setBlendMode(m);
      s.stroke.setBlendMode(m);
    },
    shadow: (color, blur, x, y) => void (s.shadow = color ? { color, blur, x, y } : null),
    fillRect: (x, y, w, h) => filled((p) => canvas.drawRect(Skia.XYWHRect(x, y, w, h), p)),
    strokeRect: (x, y, w, h) => stroked((p) => canvas.drawRect(Skia.XYWHRect(x, y, w, h), p)),
    clearRect(x, y, w, h) {
      const p = paint(PaintStyle.Fill);
      p.setBlendMode(BlendMode.Clear);
      canvas.drawRect(Skia.XYWHRect(x, y, w, h), p);
    },
    begin() {
      path = Skia.Path.Make();
      owed = null;
    },
    move: (x, y) => void own().moveTo(x, y),
    line: (x, y) => void (path.isEmpty() ? path.moveTo(x, y) : own().lineTo(x, y)),
    // Without a point to come from, a curve begins at the first one that it is given.
    quad(cx, cy, x, y) {
      if (path.isEmpty()) path.moveTo(cx, cy);
      own().quadTo(cx, cy, x, y);
    },
    cubic(ax, ay, bx, by, x, y) {
      if (path.isEmpty()) path.moveTo(ax, ay);
      own().cubicTo(ax, ay, bx, by, x, y);
    },
    ellipse(x, y, rx, ry, turn, from, to, back) {
      let sweep = to - from;
      const whole = Math.PI * 2;
      // As on the web: a whole turn or more is a whole turn, and the other way round it goes on from where it was.
      if (Math.abs(sweep) >= whole) sweep = back ? -whole : whole;
      else if (back && sweep > 0) sweep -= whole;
      else if (!back && sweep < 0) sweep += whole;
      const box = Skia.XYWHRect(x - rx, y - ry, rx * 2, ry * 2);
      const degrees = (a: number) => (a * 180) / Math.PI;
      const round = Math.abs(sweep) >= whole - 1e-6;
      const it = own();
      const first = it.isEmpty();
      // What is there is turned the other way, so that the arc goes on from its last point, and then all of it back.
      const by = (a: number) => skMatrix(times(times([1, 0, 0, 1, x, y], [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0]), [1, 0, 0, 1, -x, -y]));
      if (turn && !first) it.transform(by(-turn));
      // Skia draws nothing for an arc that ends where it began.
      const half = degrees(sweep) / 2;
      it.arcToOval(box, degrees(from), round ? half : degrees(sweep), first);
      if (round) it.arcToOval(box, degrees(from) + half, half, false);
      if (turn) it.transform(by(turn));
    },
    rect: (x, y, w, h, r) => void (r ? own().addRRect(Skia.RRectXY(Skia.XYWHRect(x, y, w, h), r, r)) : own().addRect(Skia.XYWHRect(x, y, w, h))),
    close: () => void own().close(),
    fill: () => filled((p) => canvas.drawPath(own(), p)),
    stroke: () => stroked((p) => canvas.drawPath(own(), p)),
    clip: () => canvas.clipPath(own(), ClipOp.Intersect, true),
    image(name, sx, sy, sw, sh, x, y, w, h) {
      const it = picture(name);
      if (!it) return;
      const p = paint(PaintStyle.Fill);
      p.setAlphaf(s.alpha);
      p.setBlendMode(s.blending);
      if (s.shadow) {
        const way = back([now[0], now[1], now[2], now[3], 0, 0]) ?? STILL;
        const { color, blur, x: dx, y: dy } = s.shadow;
        p.setImageFilter(Skia.ImageFilter.MakeDropShadow(way[0] * dx + way[2] * dy, way[1] * dx + way[3] * dy, blur / 2, blur / 2, skColor(color)));
      }
      // Smaller than it is, it is taken from a smaller one, or it would be full of teeth.
      const small = w < sw / 2 || h < sh / 2;
      canvas.drawImageRectOptions(it, Skia.XYWHRect(sx, sy, sw, sh), Skia.XYWHRect(x, y, w, h), FilterMode.Linear, small ? MipmapMode.Linear : MipmapMode.None, p);
    },
    text(words, x, y, size, weight, align, base, most) {
      const font = fontOf(size, weight);
      const another = font.getGlyphIDs(words).includes(0);
      const wide = another ? paragraphOf(words, size, weight, letters, true).getLongestLine() : font.measureText(words).width;
      const squeeze = most && wide > most ? most / wide : 1;
      const { ascent, descent } = font.getMetrics();
      const down = base === 1 ? -ascent : base === 2 ? -(ascent + descent) / 2 : base === 3 ? -descent : 0;
      const left = align === 1 ? -wide / 2 : align === 2 ? -wide : 0;
      // A gradient is where it was put, and not where the words are, so they are placed by their numbers.
      let [atX, atY] = [x + left, y + down];
      if (squeeze !== 1) {
        canvas.save();
        canvas.translate(x, y + down);
        canvas.scale(squeeze, 1);
        [atX, atY] = [left, 0];
      }
      filled((p) => {
        if (!another) return canvas.drawText(words, atX, atY, p, font);
        const it = paragraphOf(words, size, weight, p, p === s.fill && !s.shaded && s.blending === BlendMode.SrcOver);
        it.paint(canvas, atX, atY - (it.getLineMetrics()[0]?.baseline ?? -ascent));
      });
      if (squeeze !== 1) canvas.restore();
    },
  };
}
