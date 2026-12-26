// The river and the canoe, in metres, and nothing of how they look. `down` is how far down the river, and `x` is how far
// to the right.
export type Thing = { kind: 'rock' | 'gate'; down: number; x: number; /** Half of its width. */ wide: number; met: boolean };
export type News = 'gate' | 'missed' | 'bank' | 'sank';

const clamp = (v: number, least: number, most: number) => Math.min(most, Math.max(least, v));
/** Where the middle of the river is. It begins straight, and winds more and more. */
export const middle = (down: number) => clamp(down / 160, 0, 1) * (Math.sin(down / 43) * 8 + Math.sin(down / 21 + 1) * 2.6);
/** Half of how wide it is. */
export const half = (down: number) => 5.6 - clamp(down / 900, 0, 1) * 1.3;

export class River {
  down = 0;
  x = 0;
  /** Which way the finger wants to go, from -1 to 1, and where the bow points, in radians. */
  wish = 0;
  heading = 0;
  speed = 6;
  /** Gates passed in a row. Each one pushes. */
  chain = 0;
  push = 0;
  begun = false;
  over = false;
  things: Thing[] = [];
  private next = 34;
  private rocks = 0;

  constructor(private readonly tell: (news: News, thing?: Thing) => void) {}

  step(dt: number) {
    // Turned over, it still drifts a little.
    this.speed +=
      ((this.over ? 0 : this.begun ? 10 + Math.min(8, this.down / 140) + this.push : 5) - this.speed) *
      (this.over ? 2.5 : 1.6) *
      dt;
    this.push *= 1 - 0.32 * dt;
    this.heading += (this.wish * 0.62 - this.heading) * 5 * dt;
    this.down += Math.cos(this.heading) * this.speed * dt;
    this.x += Math.sin(this.heading) * this.speed * dt;
    while (this.next < this.down + 150) this.add();
    this.things = this.things.filter((t) => t.down > this.down - 12);
    if (this.over) return;

    // Before anybody touches it, it finds its own way down the middle.
    if (!this.begun) this.x += (middle(this.down) - this.x) * 3 * dt;
    const side = this.x - middle(this.down);
    const most = half(this.down) - 0.5;
    if (Math.abs(side) > most) {
      this.x = middle(this.down) + Math.sign(side) * most;
      this.speed *= 1 - 1.4 * dt;
      this.tell('bank');
    }
    for (const thing of this.things) {
      const far = thing.down - this.down;
      if (thing.kind === 'rock' && Math.hypot(far * 0.45, thing.x - this.x) < thing.wide + 0.2) {
        this.over = true;
        return this.tell('sank', thing);
      }
      if (thing.kind !== 'gate' || thing.met || far > 0) continue;
      thing.met = true;
      const through = Math.abs(thing.x - this.x) < thing.wide;
      this.chain = through ? this.chain + 1 : 0;
      if (through) this.push = Math.min(8, this.push + 2.6);
      this.tell(through ? 'gate' : 'missed', thing);
    }
  }

  /** After two or three rows of rocks there is a gate. They come closer and closer together. */
  private add() {
    const down = this.next;
    const [at, wide] = [middle(down), half(down)];
    this.next += Math.max(13, 22 - down / 130) * (0.85 + Math.random() * 0.4);
    if (this.rocks > 1 + Math.random() * 1.6) {
      this.rocks = 0;
      this.things.push({ kind: 'gate', down, x: at + (Math.random() - 0.5) * (wide - 1.9) * 1.7, wide: 1.55, met: false });
      return;
    }
    this.rocks++;
    // There is always a way through: what is left free is as wide as two canoes.
    const free = at + (Math.random() - 0.5) * (wide - 1.6) * 2;
    for (let i = 0; i < (Math.random() < 0.45 ? 2 : 1); i++) {
      const size = 0.55 + Math.random() * 0.75;
      const x = at + (Math.random() - 0.5) * (wide - 0.4) * 2;
      if (Math.abs(x - free) > size + 1.7) this.things.push({ kind: 'rock', down: down + i * 2.5, x, wide: size, met: false });
    }
  }
}
