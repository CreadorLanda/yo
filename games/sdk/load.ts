/**
 * A file, with word of it as it comes. The app gives up on a game that says nothing for a while: over a slow network a file of a
 * few megabytes takes longer than that, and opened again it begins from nothing, so the game never opened (a Galaxy S22+).
 *
 * `size`: about how many bytes it has. What arrives is counted after it was unpacked, and the network only knows the packed size.
 */
export async function bytes(name: string, size: number, tell: (part: number) => void): Promise<ArrayBuffer> {
  const r = await fetch(name);
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  const from = r.body?.getReader?.();
  if (!from) return r.arrayBuffer();
  const parts: Uint8Array[] = [];
  let got = 0;
  for (;;) {
    const { done, value } = await from.read();
    if (done) break;
    parts.push(value);
    got += value.length;
    tell(Math.min(0.98, got / size));
  }
  const all = new Uint8Array(got);
  let at = 0;
  for (const p of parts) {
    all.set(p, at);
    at += p.length;
  }
  return all.buffer;
}

/** So many things that come at once, as one part of the whole. `one`: the next of them, which weighs so much. */
export function counted(tell: (part: number) => void) {
  const all: { weight: number; part: number }[] = [];
  const say = () => tell(Math.min(1, all.reduce((a, x) => a + x.weight * x.part, 0)));
  return (weight: number) => {
    const it = { weight, part: 0 };
    all.push(it);
    return (part: number) => {
      it.part = Math.max(it.part, part);
      say();
    };
  };
}
