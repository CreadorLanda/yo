import type { Ink, Pen, RGBA } from '@/data/mods/canvas';

const css = ([r, g, b, a]: RGBA) => `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${a})`;
const BLENDS: GlobalCompositeOperation[] = ['source-over', 'lighter', 'multiply', 'screen', 'destination-out', 'overlay'];
const ALIGN = ['left', 'center', 'right'] as const;
const BASE = ['alphabetic', 'top', 'middle', 'bottom'] as const;

/** What react-native-web writes everything else with. */
const SYSTEM = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

/** A canvas of the page: the drawing that a mod writes in is this one. `face`: the letters of the theme, when it has its own. */
export function pagePen(c: CanvasRenderingContext2D, face: (weight: number) => string | null, picture: (name: string) => CanvasImageSource | null): Pen {
  const ink = (it: Ink): string | CanvasGradient => {
    if (!('stops' in it)) return css(it);
    const g = 'from' in it ? c.createLinearGradient(...it.from, ...it.to) : c.createRadialGradient(...it.inner.at, it.inner.r, ...it.outer.at, it.outer.r);
    for (const s of it.stops) g.addColorStop(s.at, css(s.color));
    return g;
  };
  return {
    save: () => c.save(),
    restore: () => c.restore(),
    translate: (x, y) => c.translate(x, y),
    rotate: (a) => c.rotate(a),
    scale: (x, y) => c.scale(x, y),
    fillInk: (it) => void (c.fillStyle = ink(it)),
    strokeInk: (it) => void (c.strokeStyle = ink(it)),
    alpha: (a) => void (c.globalAlpha = a),
    lineWidth: (w) => void (c.lineWidth = w),
    lineCap: (cap) => void (c.lineCap = (['butt', 'round', 'square'] as const)[cap]),
    lineJoin: (join) => void (c.lineJoin = (['miter', 'round', 'bevel'] as const)[join]),
    blend: (mode) => void (c.globalCompositeOperation = BLENDS[mode] ?? 'source-over'),
    shadow(color, blur, x, y) {
      c.shadowColor = color ? css(color) : 'transparent';
      const { a } = c.getTransform();
      c.shadowBlur = blur * a;
      c.shadowOffsetX = x * a;
      c.shadowOffsetY = y * a;
    },
    fillRect: (x, y, w, h) => c.fillRect(x, y, w, h),
    strokeRect: (x, y, w, h) => c.strokeRect(x, y, w, h),
    clearRect: (x, y, w, h) => c.clearRect(x, y, w, h),
    begin: () => c.beginPath(),
    move: (x, y) => c.moveTo(x, y),
    line: (x, y) => c.lineTo(x, y),
    quad: (cx, cy, x, y) => c.quadraticCurveTo(cx, cy, x, y),
    cubic: (ax, ay, bx, by, x, y) => c.bezierCurveTo(ax, ay, bx, by, x, y),
    ellipse: (x, y, rx, ry, turn, from, to, back) => c.ellipse(x, y, rx, ry, turn, from, to, back),
    rect: (x, y, w, h, r) => (r ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h)),
    close: () => c.closePath(),
    fill: () => c.fill(),
    stroke: () => c.stroke(),
    clip: () => c.clip(),
    image(name, sx, sy, sw, sh, x, y, w, h) {
      const it = picture(name);
      if (it) c.drawImage(it, sx, sy, sw, sh, x, y, w, h);
    },
    text(words, x, y, size, weight, align, base, most) {
      const own = face(weight);
      c.font = own ? `${size}px "${own}"` : `${weight} ${size}px ${SYSTEM}`;
      c.textAlign = ALIGN[align];
      c.textBaseline = BASE[base];
      if (most) c.fillText(words, x, y, most);
      else c.fillText(words, x, y);
    },
  };
}
