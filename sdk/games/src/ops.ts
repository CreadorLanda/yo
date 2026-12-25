/** One thing a game does in a room: `["msg", data, how?]`, `["set", key, value]` or `["mine", key, value]`. Without a value, it is taken out. */
export type Op = readonly [kind: string, ...rest: unknown[]];

/** Puts one more thing in what is about to go. Of what is set, the last value is enough, unless something was sent after it. */
export function join(box: Op[], op: Op): void {
  for (let i = box.length - 1; op[0] !== 'msg' && i >= 0 && box[i][0] !== 'msg'; i--)
    if (box[i][0] === op[0] && box[i][1] === op[1]) {
      box[i] = op;
      return;
    }
  box.push(op);
}
