import {
  BlendMode, BlurStyle, ClipOp, matchFont, PaintStyle, Skia, StrokeCap, StrokeJoin, TileMode,
  type SkCanvas, type SkFont, type SkImage, type SkPaint, type SkPath,
} from '@shopify/react-native-skia';

import type { Ink, Pen, RGBA } from '@/data/mods/canvas';

const CAPS = [StrokeCap.Butt, StrokeCap.Round, StrokeCap.Square];
const JOINS = [StrokeJoin.Miter, StrokeJoin.Round, StrokeJoin.Bevel];
const BLENDS = [BlendMode.SrcOver, BlendMode.Plus, BlendMode.Multiply, BlendMode.Screen, BlendMode.DstOut, BlendMode.Overlay];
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

type State = { fill: SkPaint; stroke: SkPaint; alpha: number; fillAlpha: number; strokeAlpha: number; shadow: { color: RGBA; blur: number; x: number; y: number } | null };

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
  let s: State = { fill: paint(PaintStyle.Fill), stroke: paint(PaintStyle.Stroke), alpha: 1, fillAlpha: 1, strokeAlpha: 1, shadow: null };
  const kept: State[] = [];
  let path: SkPath = Skia.Path.Make();
  s.stroke.setStrokeWidth(1);

  const ink = (p: SkPaint, it: Ink): number => {
    if ('stops' in it) {
      const colors = it.stops.map((x) => skColor(x.color));
      const at = it.stops.map((x) => x.at);
      p.setShader(
        'from' in it
          ? Skia.Shader.MakeLinearGradient({ x: it.from[0], y: it.from[1] }, { x: it.to[0], y: it.to[1] }, colors, at, TileMode.Clamp)
          : Skia.Shader.MakeRadialGradient({ x: it.center[0], y: it.center[1] }, it.radius, colors, at, TileMode.Clamp),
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
      canvas.translate(s.shadow.x, s.shadow.y);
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
      kept.push({ ...s, fill: s.fill.copy(), stroke: s.stroke.copy() });
    },
    restore() {
      canvas.restore();
      s = kept.pop() ?? s;
    },
    translate: (x, y) => canvas.translate(x, y),
    rotate: (a) => canvas.rotate((a * 180) / Math.PI, 0, 0),
    scale: (x, y) => canvas.scale(x, y),
    fillInk: (it) => void (s.fillAlpha = ink(s.fill, it)),
    strokeInk: (it) => void (s.strokeAlpha = ink(s.stroke, it)),
    alpha: (a) => void (s.alpha = a),
    lineWidth: (w) => s.stroke.setStrokeWidth(w),
    lineCap: (cap) => s.stroke.setStrokeCap(CAPS[cap]),
    lineJoin: (join) => s.stroke.setStrokeJoin(JOINS[join]),
    blend(mode) {
      const m = BLENDS[mode] ?? BlendMode.SrcOver;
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
    begin: () => void (path = Skia.Path.Make()),
    move: (x, y) => void path.moveTo(x, y),
    line: (x, y) => void (path.isEmpty() ? path.moveTo(x, y) : path.lineTo(x, y)),
    quad: (cx, cy, x, y) => void path.quadTo(cx, cy, x, y),
    cubic: (ax, ay, bx, by, x, y) => void path.cubicTo(ax, ay, bx, by, x, y),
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
      const add = (to_: SkPath, empty: boolean) => {
        // Skia draws nothing for an arc that ends where it began.
        const half = degrees(sweep) / 2;
        to_.arcToOval(box, degrees(from), round ? half : degrees(sweep), empty);
        if (round) to_.arcToOval(box, degrees(from) + half, half, false);
      };
      if (!turn) return add(path, path.isEmpty());
      const own = Skia.Path.Make();
      add(own, true);
      const m = Skia.Matrix();
      m.translate(x, y).rotate(turn).translate(-x, -y);
      own.transform(m);
      path.addPath(own);
    },
    rect: (x, y, w, h, r) => void (r ? path.addRRect(Skia.RRectXY(Skia.XYWHRect(x, y, w, h), r, r)) : path.addRect(Skia.XYWHRect(x, y, w, h))),
    close: () => void path.close(),
    fill: () => filled((p) => canvas.drawPath(path, p)),
    stroke: () => stroked((p) => canvas.drawPath(path, p)),
    clip: () => canvas.clipPath(path, ClipOp.Intersect, true),
    image(name, sx, sy, sw, sh, x, y, w, h) {
      const it = picture(name);
      if (!it) return;
      const p = paint(PaintStyle.Fill);
      p.setAlphaf(s.alpha);
      canvas.drawImageRect(it, Skia.XYWHRect(sx, sy, sw, sh), Skia.XYWHRect(x, y, w, h), p);
    },
    text(words, x, y, size, weight, align, base, most) {
      const font = fontOf(size, weight);
      const wide = font.measureText(words).width;
      const squeeze = most && wide > most ? most / wide : 1;
      const { ascent, descent } = font.getMetrics();
      const down = base === 1 ? -ascent : base === 2 ? -(ascent + descent) / 2 : base === 3 ? -descent : 0;
      const left = align === 1 ? -wide / 2 : align === 2 ? -wide : 0;
      canvas.save();
      canvas.translate(x, y + down);
      if (squeeze !== 1) canvas.scale(squeeze, 1);
      filled((p) => canvas.drawText(words, left, 0, p, font));
      canvas.restore();
    },
  };
}
