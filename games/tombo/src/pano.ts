/**
 * The prints of the cloth, drawn for this game: triangles point to point, rounds with rays, and lines that go up and down, as on
 * the cloths of the south of Angola and no cloth in particular. Each is in three inks, red, green and blue here, which the paint
 * gives the colours of whoever wears it.
 */
type Page = CanvasRenderingContext2D;
const N = 256;
const [A, B, C] = ['#f00', '#0f0', '#00f'];

function shape(g: Page, ink: string, points: readonly (readonly [number, number])[]) {
  g.fillStyle = ink;
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.fill();
}
function teeth(g: Page) {
  const w = N / 4,
    h = N / 2;
  for (let r = 0; r < 2; r++)
    for (let k = 0; k < 4; k++) {
      const x = k * w,
        y = r * h;
      shape(g, A, [[x + 3, y + h * 0.3], [x + w - 3, y + h * 0.3], [x + w / 2, y + 3]]);
      shape(g, C, [[x + 3, y + h * 0.35], [x + w - 3, y + h * 0.35], [x + w / 2, y + h * 0.65 - 3]]);
      for (const s of [0.25, 0.75]) {
        const [cx, cy, q] = [x + w * s, y + h * 0.81, w * 0.13];
        shape(g, B, [[cx - q, cy], [cx, cy - q], [cx + q, cy], [cx, cy + q]]);
      }
      g.fillStyle = A;
      for (const f of [0.68, 0.93]) g.fillRect(x, y + h * f, w, 3);
    }
}
function suns(g: Page) {
  const w = N / 2;
  for (const [x, y] of [[0.5, 0.5], [1.5, 0.5], [0, 1.5], [1, 1.5], [2, 1.5]]) {
    const [cx, cy] = [x * w, y * w];
    for (let i = 0; i < 12; i++) {
      const t = (i / 12) * Math.PI * 2,
        at = (a: number, r: number): [number, number] => [cx + Math.cos(a) * w * r, cy + Math.sin(a) * w * r];
      shape(g, A, [at(t - 0.13, 0.27), at(t, 0.43), at(t + 0.13, 0.27)]);
    }
    for (const [r, ink] of [[0.24, C], [0.16, A], [0.09, B]] as const) {
      g.fillStyle = ink;
      g.beginPath();
      g.arc(cx, cy, w * r, 0, Math.PI * 2);
      g.fill();
    }
  }
}
function waves(g: Page) {
  const h = N / 2;
  const line = (y: number, ink: string, wide: number) => {
    g.strokeStyle = ink;
    g.lineWidth = wide;
    g.beginPath();
    for (let x = -8; x <= N + 8; x += 2) g.lineTo(x, y + Math.sin((x / N) * Math.PI * 6) * h * 0.13);
    g.stroke();
  };
  for (let r = -1; r < 3; r++) {
    line(r * h + h * 0.25, C, h * 0.17);
    line(r * h + h * 0.44, B, h * 0.045);
    for (let k = 0; k < 6; k++) {
      const x = ((k + 0.5) / 6) * N;
      g.fillStyle = A;
      g.beginPath();
      g.arc(x, r * h + h * 0.74 + Math.sin((x / N) * Math.PI * 6) * h * 0.13, h * 0.07, 0, Math.PI * 2);
      g.fill();
    }
  }
}
export const PRINTS = [teeth, suns, waves] as const;

/** All of them side by side. `null` on a phone that draws nothing at all: the kit says so to whoever plays. */
export function panos(): HTMLCanvasElement | null {
  const page = document.createElement('canvas');
  page.width = N * PRINTS.length;
  page.height = N;
  const g = page.getContext('2d');
  if (!g) return null;
  g.fillStyle = '#000';
  g.fillRect(0, 0, page.width, N);
  PRINTS.forEach((draw, i) => {
    g.save();
    g.beginPath();
    g.rect(i * N, 0, N, N);
    g.clip();
    g.translate(i * N, 0);
    draw(g);
    g.restore();
  });
  return page;
}
