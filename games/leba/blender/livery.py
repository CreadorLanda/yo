"""The paint of the cars: `python livery.py OUT.png [who]`. The places are those that `drawn` in car.py gives."""
import sys, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import os, random

PX, S = 420.0, 2048
K = 2  # drawn at twice the size, for clean edges
FONT = os.environ.get('FONT')


def font(size):
    return ImageFont.truetype(FONT, int(size * K))


WHO = {
    # base, deep, three stripes, ink, number
    'zwo': ((62, 32, 190), (34, 16, 112), [(255, 176, 0), (255, 106, 0), (222, 36, 28)], (250, 246, 236), '244'),
    'bengo': ((238, 232, 216), (206, 196, 172), [(20, 110, 92), (30, 150, 120), (245, 180, 30)], (24, 60, 54), '17'),
    'cunene': ((206, 38, 26), (128, 16, 14), [(252, 244, 226), (24, 24, 28), (252, 190, 30)], (252, 246, 232), '58'),
    'namibe': ((22, 98, 168), (10, 48, 96), [(250, 246, 234), (255, 150, 20), (236, 60, 30)], (250, 246, 234), '91'),
}


def samakaka(d, x0, y0, w, h, colors, n):
    """A band of cloth: triangles and diamonds, small."""
    step = w / n
    a, b, c = colors
    d.rectangle([x0, y0, x0 + w, y0 + h], fill=b)
    for i in range(n):
        x = x0 + i * step
        d.polygon([(x, y0 + h), (x + step / 2, y0 + h * 0.52), (x + step, y0 + h)], fill=a)
        d.polygon([(x, y0), (x + step / 2, y0 + h * 0.48), (x + step, y0)], fill=c)
        d.polygon([(x + step / 2, y0 + h * 0.16), (x + step * 0.72, y0 + h * 0.5), (x + step / 2, y0 + h * 0.84), (x + step * 0.28, y0 + h * 0.5)], fill=b)
        d.polygon([(x + step / 2, y0 + h * 0.34), (x + step * 0.61, y0 + h * 0.5), (x + step / 2, y0 + h * 0.66), (x + step * 0.39, y0 + h * 0.5)], fill=a)


def words(im, text, at, size, fill, lean=0.0, anchor='mm', turn=0):
    f = font(size)
    l, t, r, b = f.getbbox(text)
    pad = int(size * K * 0.4)
    m = Image.new('L', (r - l + pad * 2, b - t + pad * 2), 0)
    ImageDraw.Draw(m).text((pad - l, pad - t), text, font=f, fill=255)
    if lean:
        m = m.transform(m.size, Image.AFFINE, (1, lean, -lean * m.size[1] / 2, 0, 1, 0), Image.BICUBIC)
    if turn:
        m = m.rotate(turn, expand=True, resample=Image.BICUBIC)
    x = at[0] * K - (m.size[0] / 2 if anchor[0] == 'm' else 0 if anchor[0] == 'l' else m.size[0])
    im.paste(Image.new('RGB', m.size, fill), (int(x), int(at[1] * K - m.size[1] / 2)), m)


def make(who):
    base, deep, stripes, ink, number = WHO[who]
    im = Image.new('RGB', (S * K, S * K), base)
    d = ImageDraw.Draw(im)
    rnd = random.Random(244)
    dark = (15, 13, 20)
    hot, warm, red = stripes

    def shards(at, box, turn=1):
        """Small triangles, as on the cloth, that come loose and fly back."""
        x0, x1, y0, y1 = box
        n = 26
        step = (x1 - x0) / n
        for i in range(n):
            t = i / n
            for j in range(int((y1 - y0) / step) + 1):
                if rnd.random() < t**0.75 * 1.05:
                    continue
                a, b = x0 + i * step, y0 + j * step
                k = 0.94 - 0.55 * t * rnd.random()
                up = (i + j) % 2
                c = [hot, warm, red, ink][min(3, int(rnd.random() ** 1.5 * 4))]
                m = step * (1 - k) / 2
                tri = [(a + m, b + step - m), (a + step / 2, b + m), (a + step - m, b + step - m)] if up else [(a + m, b + m), (a + step - m, b + m), (a + step / 2, b + step - m)]
                d.polygon([(p * K, q * K) for p, q in (at(*v) for v in tri)], fill=c)

    for left in (0, 1):
        oy = 616 * left
        U = (lambda y: 100 + (2.13 - y) * PX) if left else (lambda y: 100 + (y + 2.13) * PX)
        W = lambda z: oy + (1.62 - z) * PX
        P = lambda *pts: [(U(y) * K, min(max(W(z), oy), oy + 615) * K) for y, z in pts]
        d.rectangle([0, oy * K, S * K, (oy + 616) * K - 1], fill=base)
        # the triangles, thick at the back wheel and thinner towards the door
        shards(lambda a, b: (U(-2.08 + a), W(0.18 + b)), (0, 1.32, 0, 0.86))
        # a dark blade from the front wheel to the back window, with its edge of light
        d.polygon(P((2.2, 0.16), (2.2, 0.30), (1.86, 0.555), (1.30, 0.60), (0.55, 0.50), (-0.75, 0.36), (-1.3, 0.16)), fill=dark)
        d.polygon(P((1.86, 0.565), (1.30, 0.60), (0.55, 0.50), (-0.75, 0.36), (-1.0, 0.27), (-0.70, 0.385), (0.55, 0.535), (1.30, 0.645)), fill=hot)
        d.polygon(P((1.80, 0.595), (1.30, 0.645), (0.75, 0.572), (1.30, 0.672)), fill=red)
        # the pillars and the roof behind the glass
        d.polygon(P((1.0, 0.905), (0.4, 0.932), (-0.4, 0.963), (-1.1, 1.0), (-1.75, 1.025), (-1.9, 1.62), (1.0, 1.62)), fill=dark)
        # the number, on a leaning field
        d.polygon(P((0.44, 0.560), (0.50, 0.885), (-0.02, 0.905), (-0.08, 0.580)), fill=dark)
        d.polygon(P((0.425, 0.575), (0.482, 0.872), (-0.005, 0.890), (-0.062, 0.592)), fill=(250, 248, 242))
        words(im, number, (U(0.21), W(0.732)), 92 if len(number) > 2 else 112, dark, 0.16 if not left else 0.16)
        words(im, 'LEBA', (U(-0.55), W(0.675)), 74, ink, 0.16)
        words(im, 'ZWO', (U(0.30), W(0.415)), 40, ink, 0.16)
    # from above: forward is to the left, the right side of the car is up
    c0 = 1632
    T = lambda y, x: ((100 + (2.13 - y) * PX) * K, (c0 - x * PX) * K)
    d.rectangle([0, 1232 * K, S * K, S * K], fill=base)
    d.polygon([T(2.2, -0.42), T(0.95, -0.17), T(0.95, 0.17), T(2.2, 0.42)], fill=dark)
    for s in (1, -1):
        d.polygon([T(2.2, s * 0.42), T(0.95, s * 0.17), T(0.95, s * 0.205), T(2.2, s * 0.475)], fill=hot)
        d.polygon([T(2.2, s * 0.475), T(1.15, s * 0.250), T(2.2, s * 0.515)], fill=red)
    words(im, 'ZWO', [v / K for v in T(1.40, 0)], 86, ink, 0.0, turn=-90)
    # the roof
    d.polygon([T(0.80, -0.70), T(0.80, 0.70), T(-1.80, 0.70), T(-1.80, -0.70)], fill=dark)
    d.polygon([T(-0.42, -0.36), T(-0.42, 0.36), T(-0.98, 0.36), T(-0.98, -0.36)], fill=(250, 248, 242))
    words(im, number, [v / K for v in T(-0.70, 0)], 150 if len(number) > 2 else 170, dark, 0.0, turn=90)
    return im.resize((S, S), Image.LANCZOS)


# The cars of the garage, each laid out as `drawn` in body.py does: how far its nose is, how high its top, and how many points a metre has.
GARAGE = {'van': (2.35, 2.02, 300.0), 'jeep': (2.36, 2.02, 300.0), 'lux': (2.62, 1.52, 300.0), 'suv': (2.56, 1.98, 300.0), 'kupapata': (1.72, 1.52, 400.0), 'coupe': (2.26, 1.40, 300.0), 'sedan': (2.31, 1.52, 300.0), 'hatch': (1.84, 1.56, 300.0), 'trail': (2.05, 2.02, 300.0)}


def garage(who):
    front, top, px = GARAGE[who]
    base = {'van': (238, 238, 232), 'jeep': (176, 148, 104), 'lux': (13, 15, 24), 'suv': (232, 231, 226), 'kupapata': (250, 168, 8), 'coupe': (206, 22, 14), 'sedan': (188, 176, 152), 'hatch': (16, 142, 150), 'trail': (74, 112, 78)}[who]
    im = Image.new('RGB', (S * K, S * K), base)
    d = ImageDraw.Draw(im)
    for left in (0, 1):
        oy = 616 * left
        W = lambda z: (oy + (top - z) * px) * K
        U = (lambda y: (100 + (front - y) * px) * K) if left else (lambda y: (100 + (y + front) * px) * K)
        last = min(oy + 616, 1232) * K - 1
        if who == 'van':
            # The colours of the vans that everybody rides in: sky blue below, white above, and a band of cloth between.
            d.rectangle([0, W(0.900), S * K, last], fill=(24, 116, 186))
            samakaka(d, 0, W(0.900), S * K, 0.085 * px * K, [(250, 246, 234), (12, 46, 92), (255, 150, 20)], 96)
            words(im, 'LEBA  60', (U(-0.10) / K, W(0.735) / K), 58, (250, 248, 240))
            words(im, 'LUBANGO', (U(-1.88) / K, W(0.50) / K), 26, (250, 248, 240))
        elif who == 'jeep':
            words(im, '61', (U(0.60) / K, W(0.90) / K), 60, (40, 34, 26))
        elif who == 'trail':
            d.rectangle([0, oy * K, S * K, W(1.235)], fill=(240, 237, 226))
    if who in ('van', 'trail'):
        base = (238, 238, 232) if who == 'van' else base
        d.rectangle([0, 1232 * K, S * K, S * K], fill=base)
    return im.resize((S, S), Image.LANCZOS)


if __name__ == '__main__':
    who = sys.argv[2] if len(sys.argv) > 2 else 'zwo'
    (garage(who) if who in GARAGE else make(who)).save(sys.argv[1], quality=92)
