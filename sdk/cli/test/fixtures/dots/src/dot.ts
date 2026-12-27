export type Dot = { x: number; y: number; color: string };

export function dot(g: CanvasRenderingContext2D, { x, y, color }: Dot): void {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x * innerWidth, y * innerHeight, 18, 0, Math.PI * 2);
  g.fill();
}
