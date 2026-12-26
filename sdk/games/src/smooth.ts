// What a player sets arrives about twenty times a second, and never quite on time. This plays it back a moment later,
// going from one value to the next, so that it moves as it did on the phone it came from.

/** A value between two others, for whatever is made of numbers. The rest changes at once. */
function between(a: unknown, b: unknown, t: number): unknown {
  if (typeof b === 'number') return typeof a === 'number' ? a + (b - a) * t : b;
  if (typeof b !== 'object' || !b || typeof a !== 'object' || !a) return b;
  if (Array.isArray(b)) return b.map((v, i) => between((a as unknown[])[i], v, t));
  return Object.fromEntries(Object.entries(b).map(([key, v]) => [key, between((a as Record<string, unknown>)[key], v, t)]));
}

export type Track = ReturnType<typeof track>;

export function track(first: unknown, began: number) {
  const at = [{ t: began, value: first }];
  /** How long there is between two values, how far they come from when they should, and how long after it is drawn. In ms. */
  let step = 50;
  let late = 0;
  let behind = 90;
  let drawn = began;
  return {
    /** Another value came. */
    push(value: unknown, now: number): void {
      const last = at[at.length - 1];
      const off = now - last.t - step;
      if (off > step * 2) {
        // It was standing still until a step ago, and was not on its way all this time.
        at.push({ t: now - step, value: last.value }, { t: now, value });
      } else {
        // They were sent at an even pace, however they come: each one goes where it should have come, and only a little
        // of the difference is believed.
        late = Math.max(late * 0.97, Math.abs(off));
        step += off * 0.01;
        at.push({ t: last.t + Math.max(1, step + off * 0.15), value });
      }
      at.splice(0, at.length - 12);
    },
    /** How it is to be drawn now. */
    read(now: number): unknown {
      // A network that got worse asks for more time. It is taken little by little, where nobody sees it.
      const most = (now - drawn) * 0.05;
      behind += Math.min(most, Math.max(-most, step * 1.5 + late + 8 - behind));
      drawn = now;
      const when = now - behind;
      let i = at.length - 1;
      while (i > 0 && at[i].t > when) i--;
      const [a, b] = [at[i], at[i + 1]];
      return b && when > a.t ? between(a.value, b.value, (when - a.t) / (b.t - a.t)) : a.value;
    },
  };
}
