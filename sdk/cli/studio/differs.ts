/** Two colours that look this close are taken for the same, from 0 to about 1. */
const SAME = 0.06;

/**
 * How much of two pictures is different, and a picture of where. For `zwo test`:
 * the browser that is already open reads them and does the sum, so the command
 * line needs to know nothing of what a PNG is. What only differs in how an edge
 * was smoothed is not counted.
 */
export async function differs(one: string, other: string): Promise<{ part: number; picture: string | null }> {
  // The bytes are read here and not through an address: this page may ask for none but its own.
  const read = (data: string) => createImageBitmap(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: 'image/png' }));
  const [x, y] = await Promise.all([read(one), read(other)]);
  if (x.width !== y.width || x.height !== y.height) return { part: 1, picture: null };
  const pixels = (it: ImageBitmap) => {
    const g = new OffscreenCanvas(it.width, it.height).getContext('2d', { willReadFrequently: true })!;
    g.drawImage(it, 0, 0);
    return g.getImageData(0, 0, it.width, it.height);
  };
  const [p, q] = [pixels(x), pixels(y)];
  const { width: w, height: h } = p;
  const out = new ImageData(w, h);
  const far = (i: number, j: number) => {
    const [r, g, b] = [0, 1, 2].map((k) => p.data[i + k] - q.data[j + k]);
    return Math.sqrt(0.3 * r * r + 0.59 * g * g + 0.11 * b * b) / 255;
  };
  let count = 0;
  for (let v = 0; v < h; v++)
    for (let u = 0; u < w; u++) {
      const i = (v * w + u) * 4;
      let off = far(i, i) > SAME;
      // Beside it in the other picture there is the same colour: an edge that moved by less than a point.
      for (let dv = -1; off && dv <= 1; dv++)
        for (let du = -1; off && du <= 1; du++) {
          const [s, t] = [u + du, v + dv];
          if (s >= 0 && t >= 0 && s < w && t < h && far(i, (t * w + s) * 4) <= SAME) off = false;
        }
      if (off) count++;
      const grey = 255 - (255 - (q.data[i] * 0.3 + q.data[i + 1] * 0.59 + q.data[i + 2] * 0.11)) * 0.25;
      out.data.set(off ? [229, 45, 60, 255] : [grey, grey, grey, 255], i);
    }
  const canvas = new OffscreenCanvas(w, h);
  canvas.getContext('2d')!.putImageData(out, 0, 0);
  const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer());
  let text = '';
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return { part: count / (w * h), picture: btoa(text) };
}
