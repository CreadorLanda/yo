import { expect, test } from 'bun:test';

import { axisOf, cubeFace, fitIn, letGo, photoFrame, pulled, turnOf, zoomFrame } from '../components/motion/zoom';

const W = 400;
const H = 800;
const ring = { x: 20, y: 100, w: 60, h: 60, r: 30 };

test('it starts exactly over what was touched', () => {
  const f = zoomFrame(0, 0, 0, ring, W, H);
  expect(f.scale).toBeCloseTo(60 / W);
  expect(W / 2 + f.x).toBeCloseTo(50); // the middle of the ring
  expect(H / 2 + f.y).toBeCloseTo(130);
  expect(f.radius * f.scale).toBeCloseTo(30); // as round as the ring, once made small
  expect(f.opacity).toBe(0);
  expect(f.shade).toBe(0);
});

test('open, it fills the screen and hides what is behind', () => {
  expect(zoomFrame(1, 0, 0, ring, W, H)).toEqual({ x: 0, y: 0, scale: 1, radius: 0, opacity: 1, shade: 1 });
});

test('it can be seen well before it has arrived', () => {
  expect(zoomFrame(0.4, 0, 0, ring, W, H).opacity).toBe(1);
});

test('the finger carries it one to one, a little smaller and rounder', () => {
  const f = zoomFrame(1, 30, 200, ring, W, H);
  expect([f.x, f.y]).toEqual([30, 200]);
  expect(f.scale).toBeLessThan(1);
  expect(f.scale).toBeGreaterThan(0.85);
  expect(f.radius).toBeGreaterThan(20);
  expect(f.shade).toBeLessThan(0.7);
  expect(f.opacity).toBe(1);
});

test('pushed up it does not move: there is nowhere to go', () => {
  expect(zoomFrame(1, 0, -90, ring, W, H)).toEqual(zoomFrame(1, 0, 0, ring, W, H));
});

test('let go, it goes home from where the finger left it', () => {
  const held = zoomFrame(1, 30, 200, ring, W, H);
  const half = zoomFrame(0.5, 30, 200, ring, W, H);
  const home = zoomFrame(0, 30, 200, ring, W, H);
  expect(half.x).toBeCloseTo((held.x + home.x) / 2);
  expect(half.y).toBeCloseTo((held.y + home.y) / 2);
  expect(home).toEqual(zoomFrame(0, 0, 0, ring, W, H));
});

test('with nowhere to go back to it leaves downwards, from where it is', () => {
  const from = zoomFrame(1, 30, 200, null, W, H);
  const gone = zoomFrame(0, 30, 200, null, W, H);
  expect(gone.x).toBe(from.x);
  expect(gone.y).toBeGreaterThan(from.y);
  expect(gone.opacity).toBe(0);
});

test('something as small as a dot still starts at a size that can be drawn', () => {
  expect(zoomFrame(0, 0, 0, { x: 0, y: 0, w: 2, h: 2, r: 1 }, W, H).scale).toBeGreaterThan(0.05);
});

test('a long pull or a quick flick closes it; a hesitation does not', () => {
  expect(letGo(95, 0)).toBe(true);
  expect(letGo(80, 0)).toBe(false);
  expect(letGo(40, 900)).toBe(true);
  expect(letGo(40, 100)).toBe(false);
  expect(letGo(160, -600)).toBe(false); // pushed back up on the way out
  expect(letGo(-50, 900)).toBe(false);
});

test('the first movement decides the way, and up is no way', () => {
  expect(axisOf(14, 3)).toBe('x');
  expect(axisOf(-14, 9)).toBe('x');
  expect(axisOf(4, 13)).toBe('y');
  expect(axisOf(2, -15)).toBeNull();
});

test('the two faces of the cube meet along one edge, at the same height', () => {
  for (const f of [0.1, 0.5, 0.8]) {
    const out = cubeFace(-f, W);
    const next = cubeFace(1 - f, W);
    // Seen from the front, a face turned by an angle keeps the cosine of its width.
    const half = (a: number) => (W / 2) * Math.cos((a * Math.PI) / 180);
    expect(out.x + half(out.angle)).toBeCloseTo(next.x - half(next.angle));
    const near = (face: { scale: number; angle: number }) =>
      face.scale / (1 - Math.sin((Math.abs(face.angle) * Math.PI) / 180) / 4);
    expect(near(out)).toBeCloseTo(1);
    expect(near(next)).toBeCloseTo(1);
  }
});

test('a face square on is flat, and one a whole turn away is not drawn', () => {
  expect(cubeFace(0, W)).toEqual({ x: 0, scale: 1, angle: 0, shade: 0, shown: true });
  expect(cubeFace(1, W).shown).toBe(false);
  expect(cubeFace(-2, W).shown).toBe(false);
});

test('past the last one it gives, less and less', () => {
  expect(pulled(0, W)).toBe(0);
  expect(pulled(100, W)).toBeGreaterThan(20);
  expect(pulled(100, W)).toBeLessThan(60);
  expect(pulled(-100, W)).toBe(-pulled(100, W));
  expect(pulled(5000, W)).toBeLessThan(W / 2);
});

test('a turn is taken by going far enough or fast enough, the way it was going', () => {
  expect(turnOf(-160, 0, W)).toBe(1);
  expect(turnOf(160, 0, W)).toBe(-1);
  expect(turnOf(-40, -700, W)).toBe(1);
  expect(turnOf(-40, 0, W)).toBe(0);
  expect(turnOf(-160, 700, W)).toBe(0); // thrown back
});

/** A photo that opens out of its bubble, where only part of it was showing. */
const thumb = { x: 20, y: 100, w: 200, h: 200, r: 12 };
const wide = { w: 400, h: 225 };

test('a photo starts as what was seen of it in the bubble, to the pixel', () => {
  const f = photoFrame(0, 0, 0, thumb, wide, W, H);
  expect(f.w * f.scale).toBeCloseTo(200);
  expect(f.h * f.scale).toBeCloseTo(200);
  expect(wide.h * f.scale).toBeCloseTo(200); // it fills the bubble, and the sides are cut
  expect(W / 2 + f.x).toBeCloseTo(120);
  expect(H / 2 + f.y).toBeCloseTo(200);
  expect(f.radius * f.scale).toBeCloseTo(12);
  expect(f.opacity).toBe(1); // it is the bubble's own picture that moves
});

test('open, nothing of it is cut', () => {
  expect(photoFrame(1, 0, 0, thumb, wide, W, H)).toEqual({ x: 0, y: 0, scale: 1, w: W, h: H, radius: 0, opacity: 1, shade: 1 });
});

test('a photo can be thrown away upwards too', () => {
  const up = photoFrame(1, 12, -200, thumb, wide, W, H);
  expect([up.x, up.y]).toEqual([12, -200]);
  expect(up.shade).toBeLessThan(0.7);
});

test('with no bubble to go back to it fades where it is', () => {
  const gone = photoFrame(0, 12, -200, null, wide, W, H);
  expect([gone.x, gone.y]).toEqual([12, -200]);
  expect(gone.opacity).toBe(0);
  expect([gone.w, gone.h]).toEqual([W, H]);
});

test('a photo is as large as the screen lets it be without cutting it', () => {
  expect(fitIn(1600, 900, W, H)).toEqual({ w: 400, h: 225 });
  expect(fitIn(300, 1200, W, H)).toEqual({ w: 200, h: 800 });
  expect(fitIn(0, 0, W, H)).toEqual({ w: W, h: H });
});
