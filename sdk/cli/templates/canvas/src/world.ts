// The rules of the game, and nothing of how it looks or who plays it. Its units are its own: 720 of them from top to
// bottom, whatever the phone.
export const TALL = 720;
const GRAVITY = 1500;
/** How far away a kite can be caught, and how short the thread gets. */
const REACH = 390;
const SHORT = 125;
/** What a swing gains by itself, and up to which speed. */
const PULL = 170;
const KICK = 700;
const FAST = 640;

export type Kite = { x: number; y: number; /** How far it is pulled down. */ dip: number; passed: boolean };
export type News = 'passed' | 'caught' | 'fell';

export class World {
  time = 0;
  points = 0;
  /** Kites passed since the last one that was caught. */
  streak = 0;
  kites: Kite[] = [{ x: 0, y: 200, dip: 0, passed: true }];
  child = { x: -140, y: 370, vx: 0, vy: 0, /** The angle of the body. */ lean: 0 };
  held: Kite | null = this.kites[0];
  /** It swings on the first kite until somebody lets go. */
  begun = false;
  over = false;
  private thread = 220;

  constructor(private readonly tell: (news: News) => void) {
    for (let i = 0; i < 6; i++) this.addKite();
  }

  /** Each one a little further than the last, up to what can still be reached. */
  private addKite() {
    const last = this.kites[this.kites.length - 1];
    const far = Math.min(350, 215 + last.x / 85) * (0.85 + Math.random() * 0.3);
    this.kites.push({ x: last.x + far, y: 140 + Math.random() * 130, dip: 0, passed: false });
  }

  /** The one that would be caught now. */
  next(): Kite | null {
    const { x, y } = this.child;
    const near = this.kites.filter((k) => k.x > x - 70 && Math.hypot(k.x - x, k.y - y) < REACH);
    return near.sort((a, b) => Math.abs(a.x - x - 80) - Math.abs(b.x - x - 80))[0] ?? null;
  }

  hold() {
    if (this.held) return;
    this.held = this.next();
    if (!this.held) return;
    this.thread = Math.hypot(this.held.x - this.child.x, this.held.y - this.child.y);
    this.held.dip = 26;
    this.streak = 0;
    this.tell('caught');
  }
  release() {
    this.begun = true;
    this.held = null;
  }

  step(dt: number) {
    if (this.over) return;
    const { child, held } = this;
    this.time += dt;
    for (const kite of this.kites) kite.dip *= 1 - 5 * dt;
    child.vy += GRAVITY * dt;
    child.x += child.vx * dt;
    child.y += child.vy * dt;

    if (held) {
      // Pulling in the thread and kicking is what gives speed, as on any swing. So nobody hangs still for long.
      if (this.begun) {
        this.thread = Math.max(SHORT, this.thread - PULL * dt);
        if (Math.hypot(child.vx, child.vy) < FAST) child.vx += (child.vx < 0 ? -KICK : KICK) * dt;
      }
      const far = Math.hypot(child.x - held.x, child.y - held.y);
      if (far > this.thread) {
        // The thread is tight: back to where it ends, without the speed that goes outwards.
        const [nx, ny] = [(child.x - held.x) / far, (child.y - held.y) / far];
        const outwards = child.vx * nx + child.vy * ny;
        child.x = held.x + nx * this.thread;
        child.y = held.y + ny * this.thread;
        child.vx -= outwards * nx;
        child.vy -= outwards * ny;
      }
    }
    const lean = held ? Math.atan2(held.x - child.x, child.y - held.y) : Math.max(-1, Math.min(1, -child.vx / 900));
    child.lean += (lean - child.lean) * Math.min(1, (held ? 30 : 7) * dt);

    const kite = this.kites.find((k) => !k.passed);
    if (this.begun && kite && child.x > kite.x) {
      kite.passed = true;
      // The second one passed in the same flight is worth two, and the third one three.
      this.points += ++this.streak;
      this.addKite();
      this.tell('passed');
    }
    if (this.kites[0].x < child.x - 900) this.kites.shift();
    this.over = child.y > TALL + 90;
    if (this.over) this.tell('fell');
  }
}
