import { glyph, has } from './glyphs.ts';
import type { Move } from './seen.ts';
import { boxOf, high, on, wide } from './page.ts';

/**
 * What the person does: thumbs, keys, a mouse or a controller. The stick is born where the left thumb falls, and any other
 * finger turns the camera, at the same time and for as long as they like.
 */
export type Asks = {
  /** Degrees across and down. */
  look(across: number, down: number): void;
  /** A short touch on the picture. */
  tap(x: number, y: number): void;
  /** Nearer (below zero) or further. */
  zoom(much: number): void;
  act(): void;
  button(id: string): void;
  move(move: Move): void;
  phrase(n: number): void;
  /** The first touch or key: from then on there may be sound. */
  woke(): void;
};

export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, name = '', to?: Element | null, words?: string): HTMLElementTagNameMap[K] => {
  const it = document.createElement(tag);
  if (name) it.className = name;
  if (words !== undefined) it.textContent = words;
  to?.append(it);
  return it;
};

const REACH = 50;
/** Up to here it was a touch, and not a turn of the camera. */
const TAP = { ms: 230, px: 11 };
const MOVES: [Move, pt: string, en: string][] = [
  ['wave', 'Acenar', 'Wave'],
  ['cheer', 'Festejar', 'Cheer'],
  ['dance', 'Dançar', 'Dance'],
  ['clap', 'Bater palmas', 'Clap'],
  ['laugh', 'Rir', 'Laugh'],
  ['point', 'Apontar', 'Point'],
  ['cry', 'Chorar', 'Cry'],
  ['bow', 'Fazer vénia', 'Bow'],
];
const KEYS: Record<string, [x: number, y: number]> = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const SPARE = ['KeyJ', 'KeyK', 'KeyL'];
type Finger = { kind: 'stick' | 'look'; x: number; y: number; from: [number, number]; at: number; far: number };
type Extra = { el: HTMLButtonElement; words: string; key: string; ready: boolean };

export class Hands {
  /** The stick, from -1 to 1: across, and ahead. */
  readonly stick = { x: 0, y: 0 };
  jump = false;
  private readonly touch: HTMLElement;
  private readonly ring: HTMLElement;
  private readonly knob: HTMLElement;
  private readonly finger: HTMLElement;
  private readonly thumb: HTMLElement;
  private readonly jumper: HTMLButtonElement;
  private readonly fan: HTMLButtonElement;
  private actor: HTMLButtonElement | null = null;
  private readonly leaves: HTMLElement[] = [];
  private readonly extras = new Map<string, Extra>();
  private readonly fingers = new Map<number, Finger>();
  private readonly held = new Set<string>();
  private pressed = false;
  private pad = { x: 0, y: 0, jump: false, was: [] as boolean[] };
  private said: readonly string[] = [];
  /** Shown with keys and no thumbs, until a finger comes. */
  private mouse: boolean;
  private readonly ends: (() => void)[] = [];
  private awake = false;
  private used = false;
  private shown = true;

  constructor(
    private readonly root: HTMLElement,
    private readonly pt: boolean,
    private readonly asks: Asks,
  ) {
    this.touch = el('div', 'zw-touch', root);
    this.ring = el('div', 'zw-stick rests', root);
    this.knob = el('i', '', this.ring);
    this.finger = el('b', '', this.ring);
    this.finger.innerHTML = glyph('hand');
    this.ring.classList.add('shows');
    this.thumb = el('div', 'zw-thumb', root);
    this.jumper = this.round('zw-round zw-jump', 'jump', pt ? 'Saltar' : 'Jump', this.thumb);
    this.fan = this.round('zw-fan zw-pill', 'smile', pt ? 'Gestos e frases' : 'Moves and phrases', root);
    this.fan.setAttribute('aria-expanded', 'false');
    this.mouse = matchMedia('(hover: hover) and (pointer: fine)').matches && !navigator.maxTouchPoints;
    this.wire();
    this.settle();
  }

  private round(name: string, drawing: string, label: string, to: Element) {
    const b = el('button', `zw-b ${name}`, to);
    b.type = 'button';
    b.innerHTML = glyph(drawing);
    b.setAttribute('aria-label', label);
    return b;
  }
  private on<K extends keyof WindowEventMap>(to: EventTarget, event: K | string, hear: (e: never) => void, how?: AddEventListenerOptions) {
    to.addEventListener(event, hear as EventListener, how);
    this.ends.push(() => to.removeEventListener(event, hear as EventListener, how));
  }
  private wake() {
    this.asks.woke();
    this.awake = true;
  }

  private wire() {
    const { touch } = this;
    this.on(touch, 'pointerdown', (e: PointerEvent) => this.down(e));
    this.on(window, 'pointermove', (e: PointerEvent) => this.moved(e));
    for (const end of ['pointerup', 'pointercancel']) this.on(window, end, (e: PointerEvent) => this.up(e));
    // A phone only lets a page sound from when the finger goes up.
    this.on(window, 'pointerup', () => this.asks.woke());
    this.on(this.root, 'contextmenu', (e: Event) => e.preventDefault());
    // Safari scrolls and zooms the page if this is not said to it in its own way.
    this.on(this.root, 'touchmove', (e: Event) => e.cancelable && e.preventDefault(), { passive: false });
    this.on(touch, 'wheel', (e: WheelEvent) => {
      e.preventDefault();
      this.asks.zoom(Math.sign(e.deltaY) * Math.min(1, Math.abs(e.deltaY) / 80));
    }, { passive: false });
    this.on(window, 'keydown', (e: KeyboardEvent) => this.key(e, true));
    this.on(window, 'keyup', (e: KeyboardEvent) => this.key(e, false));
    this.on(window, 'blur', () => this.rest());
    // A button answers when the finger comes down, and not when it goes up again.
    this.press(this.jumper, () => (this.pressed = true), () => (this.pressed = false));
    this.press(this.fan, () => this.open(this.fan.getAttribute('aria-expanded') !== 'true'));
  }
  /** Down with the finger, or with a key when it has the focus. */
  private press(b: HTMLElement, down: () => void, up: () => void = () => {}) {
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.wake();
      if (e.pointerType !== 'mouse') this.thumbs();
      try {
        b.setPointerCapture(e.pointerId);
      } catch {
        // It is up already.
      }
      b.classList.add('down');
      down();
    });
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'])
      b.addEventListener(end, () => {
        if (!b.classList.contains('down')) return;
        b.classList.remove('down');
        up();
      });
    b.addEventListener('click', (e) => {
      // A reader of the screen presses with no finger.
      if (e.detail !== 0) return;
      down();
      setTimeout(up, 120);
    });
  }
  private thumbs() {
    if (!this.mouse) return;
    this.mouse = false;
    this.settle();
  }

  private down(e: PointerEvent) {
    this.wake();
    if (e.pointerType !== 'mouse') this.thumbs();
    this.open(false);
    const { x, y } = on(e);
    const free = ![...this.fingers.values()].some((f) => f.kind === 'stick');
    const kind = e.pointerType !== 'mouse' && free && x < wide() * 0.46 ? 'stick' : 'look';
    this.fingers.set(e.pointerId, { kind, x, y, from: [x, y], at: performance.now(), far: 0 });
    if (kind !== 'stick') return;
    // Whoever has used it once needs no finger to show it.
    this.used = true;
    this.finger.remove();
    this.ring.classList.remove('shows');
    this.ring.classList.remove('rests');
    this.ring.classList.add('on');
    this.place(x, y);
    this.knob.style.transform = '';
  }
  private place(x: number, y: number) {
    this.ring.style.left = `${x}px`;
    this.ring.style.top = `${y}px`;
  }
  private moved(e: PointerEvent) {
    const f = this.fingers.get(e.pointerId);
    if (!f) return;
    const { x, y } = on(e);
    const [dx, dy] = [x - f.x, y - f.y];
    f.far = Math.max(f.far, Math.hypot(x - f.from[0], y - f.from[1]));
    if (f.kind === 'look') {
      [f.x, f.y] = [x, y];
      // From one side of a phone to the other is half of the way round, and a little of the way up.
      const much = Math.min(0.42, 175 / Math.min(wide(), 560));
      if (f.far > 3) this.asks.look(-dx * much, dy * much * 0.62);
      return;
    }
    const far = Math.hypot(dx, dy);
    if (far > REACH * 1.25) {
      // The ring comes along, so that turning back is always as near.
      const k = 1 - (REACH * 1.25) / far;
      f.x += dx * k;
      f.y += dy * k;
      this.place(f.x, f.y);
    }
    const much = Math.min(1, Math.max(0, far - 5) / (REACH - 5));
    this.stick.x = far ? (dx / far) * much : 0;
    this.stick.y = far ? (-dy / far) * much : 0;
    const k = far > REACH ? REACH / far : 1;
    this.knob.style.transform = `translate(${dx * k}px,${dy * k}px)`;
  }
  private up(e: PointerEvent) {
    const f = this.fingers.get(e.pointerId);
    if (!f) return;
    this.fingers.delete(e.pointerId);
    if (e.type === 'pointerup' && f.far < TAP.px && performance.now() - f.at < TAP.ms) this.asks.tap(on(e).x, on(e).y);
    if (f.kind !== 'stick') return;
    this.stick.x = this.stick.y = 0;
    this.ring.classList.remove('on');
    this.knob.style.transform = '';
  }

  private key(e: KeyboardEvent, down: boolean) {
    const { target } = e;
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || e.ctrlKey || e.metaKey || e.altKey) return;
    const { code } = e;
    if (down) this.wake();
    if (code in KEYS || code === 'Space' || code.startsWith('Shift')) {
      if (code === 'Space' && target instanceof HTMLButtonElement) return;
      e.preventDefault();
      if (down) this.held.add(code);
      else this.held.delete(code);
      return;
    }
    if (!down || e.repeat) return;
    if (code === 'KeyE' || (code === 'Enter' && !(target instanceof HTMLButtonElement))) this.asks.act();
    else if (code === 'KeyQ') this.open(this.fan.getAttribute('aria-expanded') !== 'true');
    else if (code === 'Escape') this.open(false);
    else if (/^Digit[1-8]$/.test(code) && !this.fan.hidden) this.asks.move(MOVES[Number(code[5]) - 1][0]);
    else for (const [id, b] of this.extras) if (b.key === code) this.asks.button(id);
  }
  /** Everything is let go. */
  rest() {
    this.held.clear();
    this.fingers.clear();
    this.stick.x = this.stick.y = 0;
    this.pressed = false;
    this.ring.classList.remove('on');
  }

  /** What is wanted now, whoever it comes from. Once for each picture. */
  read(seconds: number): { x: number; y: number; jump: boolean } {
    this.controller(seconds);
    let { x, y } = this.stick;
    let [kx, ky] = [0, 0];
    for (const code of this.held) {
      const k = KEYS[code];
      if (k) [kx, ky] = [kx + k[0], ky + k[1]];
    }
    const far = Math.hypot(kx, ky);
    if (far) {
      const walks = this.held.has('ShiftLeft') || this.held.has('ShiftRight');
      [x, y] = [(kx / far) * (walks ? 0.45 : 1), (ky / far) * (walks ? 0.45 : 1)];
    }
    if (Math.hypot(this.pad.x, this.pad.y) > 0.16) [x, y] = [this.pad.x, this.pad.y];
    return { x, y, jump: this.pressed || this.held.has('Space') || this.pad.jump };
  }
  private controller(seconds: number) {
    const { pad } = this;
    const it = Array.from(navigator.getGamepads?.() ?? []).find((g) => g?.connected);
    if (!it) {
      pad.x = pad.y = 0;
      pad.jump = false;
      return;
    }
    const [lx = 0, ly = 0, rx = 0, ry = 0] = it.axes;
    [pad.x, pad.y] = [lx, -ly];
    if (Math.hypot(rx, ry) > 0.14) this.asks.look(-rx * 190 * seconds, ry * 105 * seconds);
    const now = it.buttons.map((b) => b.pressed);
    const first = (n: number) => now[n] && !pad.was[n];
    pad.jump = !!now[0];
    if (now.some((b, i) => b && !pad.was[i])) this.wake();
    if (first(2) || first(3)) this.asks.act();
    if (first(9) || first(12)) this.open(this.fan.getAttribute('aria-expanded') !== 'true');
    [...this.extras.keys()].forEach((id, i) => first([1, 5, 7][i]) && this.asks.button(id));
    pad.was = now;
  }

  // ---- what the game shows for the thumb

  act(what: { words: string; icon: string } | null) {
    this.actor?.remove();
    this.actor = null;
    if (!what || !this.shown) return;
    const b = el('button', 'zw-b zw-act', this.thumb);
    b.type = 'button';
    b.innerHTML = glyph(has(what.icon) ? what.icon : 'press');
    el('span', '', b, what.words);
    if (this.mouse) el('span', 'zw-key', b, 'E');
    this.press(b, () => this.asks.act());
    this.actor = b;
  }
  button(id: string, how: { words: string; icon?: string; key?: string; ready: boolean } | null) {
    const was = this.extras.get(id);
    if (!how) {
      was?.el.remove();
      this.extras.delete(id);
    } else if (was) {
      was.el.classList.toggle('off', !how.ready);
      const said = was.el.querySelector('span')!;
      said.textContent = how.words;
      said.style.setProperty('--fits', String(Math.min(1, 7.6 / how.words.length)));
      was.el.setAttribute('aria-label', how.words);
    } else if (this.extras.size < 3) {
      const key = how.key ? `Key${how.key.toUpperCase()}` : SPARE[this.extras.size];
      const b = this.round('zw-round zw-pill', how.icon && has(how.icon) ? how.icon : 'dot', how.words, this.thumb);
      // A long word is written smaller, and not cut.
      el('span', '', b, how.words).style.setProperty('--fits', String(Math.min(1, 7.6 / how.words.length)));
      if (this.mouse) b.title = `${how.words} (${key.slice(3)})`;
      this.press(b, () => this.asks.button(id));
      this.extras.set(id, { el: b, words: how.words, key, ready: how.ready });
    }
    this.settle();
  }
  phrases(all: readonly string[]) {
    this.said = all;
  }
  /** The moves on the arc of a fan, and the phrases below them. */
  open(yes: boolean) {
    if (yes === (this.fan.getAttribute('aria-expanded') === 'true')) return;
    this.fan.setAttribute('aria-expanded', String(yes));
    this.fan.classList.toggle('open', yes);
    this.root.classList.toggle('fan', yes);
    this.fan.innerHTML = glyph(yes ? 'close' : 'smile');
    this.leaves.splice(0).forEach((l) => l.remove());
    if (!yes) return;
    MOVES.forEach(([move, pt, en], i) => {
      // Two arcs, one inside the other, from the side of the screen to below the button.
      const inner = i < 3;
      const [r, n, k] = inner ? [72, 3, i] : [138, 5, i - 3];
      const a = ((8 + (82 * k) / (n - 1)) * Math.PI) / 180;
      const b = this.round('zw-leaf zw-pill', move, this.pt ? pt : en, this.root);
      b.style.setProperty('--x', `${-Math.cos(a) * r}px`);
      b.style.setProperty('--y', `${Math.sin(a) * r}px`);
      b.style.setProperty('--d', `${i * 16}ms`);
      this.press(b, () => {
        this.asks.move(move);
        this.open(false);
      });
      this.leaves.push(b);
    });
    if (!this.said.length) return;
    const list = el('div', 'zw-says', this.root);
    this.said.forEach((words, i) => {
      const b = el('button', 'zw-b zw-pill', list, words);
      b.type = 'button';
      b.style.setProperty('--d', `${90 + i * 22}ms`);
      this.press(b, () => {
        this.asks.phrase(i);
        this.open(false);
      });
      // On a low screen, or with big letters, the last ones would lie over the jump.
      const thumb = this.jumper.hidden || wide() > high() ? high() : boxOf(this.jumper).top;
      if (list.offsetTop + b.offsetTop + b.offsetHeight > thumb - 8) b.remove();
    });
    this.leaves.push(list);
  }

  /** Everything in its place around the thumb. */
  private settle() {
    const thumbs = !this.mouse && this.shown;
    this.jumper.hidden = !thumbs;
    this.ring.hidden = !thumbs;
    this.fan.hidden = !this.shown;
    // Around the jump, within reach of the thumb that is on it.
    const spots = thumbs ? [[-98, 2], [-80, 74], [-6, 98]] : [[0, 0], [-76, 0], [-152, 0]];
    [...this.extras.values()].forEach((b, i) => {
      b.el.style.right = `${-spots[i][0]}px`;
      b.el.style.bottom = `${spots[i][1]}px`;
      b.el.hidden = !this.shown;
    });
    this.thumb.style.setProperty('--more', this.extras.size > 2 ? '72px' : thumbs ? '0px' : this.extras.size ? '-22px' : '-98px');
    if (!this.used) this.place(Math.max(84, Math.min(110, wide() * 0.24)), high() - 112);
  }
  resize() {
    this.settle();
  }
  private turner: HTMLButtonElement | null = null;
  /** A button that lays the page down, for a game that is played both ways. */
  turns(hear: () => void) {
    this.turner = this.round('zw-turn zw-pill', 'turn', '', this.root);
    this.press(this.turner, hear);
  }
  /** `may`: there is something to turn. */
  turned(may: boolean, lies: boolean) {
    if (!this.turner) return;
    this.turner.hidden = !may;
    // What is said in the middle keeps away from it.
    this.root.classList.toggle('turns', may);
    const label = lies ? (this.pt ? 'Jogar na vertical' : 'Play upright') : this.pt ? 'Jogar na horizontal' : 'Play sideways';
    this.turner.setAttribute('aria-label', label);
  }
  /** Without hands: whoever watches, or a world that is only looked at. */
  show(yes: boolean) {
    this.shown = yes;
    if (!yes) this.act(null);
    this.open(false);
    this.settle();
  }
  get hasKeys() {
    return this.mouse;
  }
  drop() {
    for (const end of this.ends) end();
    void this.awake;
  }
}
