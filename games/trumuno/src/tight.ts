/** Reads what blender/tight.py wrote: steps from one number to the next, the low bytes before the high ones. Each has `k` parts and `wide` bytes. */
export function loose(b: Uint8Array, at: number, n: number, k: number, wide: number): { got: Int32Array; at: number } {
  const all = n * k,
    got = new Int32Array(all),
    top = 1 << (8 * wide);
  for (let c = 0; c < k; c++) {
    let v = 0;
    for (let i = 0; i < n; i++) {
      const p = c * n + i;
      let z = 0;
      for (let w = 0; w < wide; w++) z |= b[at + w * all + p] << (8 * w);
      v = (v + (z & 1 ? -((z + 1) >> 1) : z >> 1)) & (top - 1);
      got[i * k + c] = v;
    }
  }
  return { got, at: at + all * wide };
}
/** The same numbers where they may be below zero. */
export const signed = (a: Int32Array, wide: number) => {
  const top = 1 << (8 * wide);
  for (let i = 0; i < a.length; i++) if (a[i] >= top >> 1) a[i] -= top;
  return a;
};
