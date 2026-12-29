import { boxOf } from './page.ts';
import type { Face } from './face.ts';
import { glyph, glyphOf } from './glyphs.ts';
import { el } from './hands.ts';

/** Where a place of the world is on the screen: pixels, how far away, and whether it is in front at all. */
export type Spot = { x: number; y: number; far: number; front: boolean };
export type Tag = { at: () => [number, number, number]; name?: string; color?: string; near: number; fades: number; el: HTMLElement; talk?: HTMLElement; until: number; mine?: boolean };

/** What is read over the picture. It is said to a reader of the screen too, once and in order. */
export class Written {
  private readonly head: HTMLElement;
  private readonly top: HTMLElement;
  private readonly news: HTMLElement;
  private readonly live: HTMLElement;
  private readonly counts = new Map<string, { el: HTMLElement; b: HTMLElement; small: HTMLElement; value: number }>();
  private clock_: HTMLElement | null = null;
  private title_: HTMLElement | null = null;
  private list: HTMLElement | null = null;
  private readonly arrows = new Map<string, { el: HTMLElement; at: [number, number, number]; look?: string; words: string }>();
  private readonly tags = new Set<Tag>();
  private readonly wipe_: HTMLElement;
  private out: HTMLElement | null = null;

  constructor(
    private readonly root: HTMLElement,
    private readonly pt: boolean,
  ) {
    this.head = el('div', 'zw-head', root);
    this.top = el('div', 'zw-top', this.head);
    this.news = el('div', 'zw-news', this.head);
    this.live = el('div', '', root);
    this.live.setAttribute('aria-live', 'polite');
    this.live.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)';
    this.wipe_ = el('div', 'zw-wipe', root);
  }
  private tell(words: string) {
    const p = el('p', '', this.live, words);
    setTimeout(() => p.remove(), 4000);
  }
  private away(it: Element) {
    if (it.classList.contains('bye')) return;
    it.classList.add('bye');
    setTimeout(() => it.remove(), 230);
  }

  /** `high`: at the top, with somebody's face below it. */
  title(words: string, small: string, seconds: number, high = false) {
    this.title_?.remove();
    const it = (this.title_ = el('div', `zw-title${high ? ' high' : ''}`, this.root));
    const b = el('b', '', it, words);
    // A few words stay in one line, and more go down a size, and not out of the screen.
    const [long, all] = [Math.max(1, ...words.split(/\s/).map((w) => w.length)), words.length];
    b.style.setProperty('--zw-big', String(Math.max(0.42, Math.min(1, 13 / long, all > 20 ? 27 / all : 14 / Math.max(1, all)))));
    if (small) el('span', '', it, small);
    this.root.classList.toggle('ends', high);
    this.tell(small ? `${words}. ${small}` : words);
    setTimeout(() => {
      this.away(it);
      if (this.title_ === it) this.root.classList.remove('ends');
    }, seconds * 1000);
  }
  message(words: string, seconds: number) {
    while (this.news.children.length > 1) this.news.firstElementChild!.remove();
    // The same again only stays for longer.
    const p = el('p', 'zw-pill', this.news, words);
    this.tell(words);
    setTimeout(() => this.away(p), seconds * 1000);
  }
  count(left: number) {
    this.root.querySelector('.zw-three')?.remove();
    const it = el('div', 'zw-three', this.root, left ? String(left) : this.pt ? 'Já!' : 'Go!');
    // What there is to do is read while it counts: the number stays under it, however large the letters are.
    if (this.news.childElementCount) it.style.top = `max(30%, ${Math.round(boxOf(this.news).bottom - boxOf(this.root).top)}px)`;
    this.tell(it.textContent!);
    setTimeout(() => it.remove(), 960);
  }
  clock(left: number | null) {
    if (left === null) {
      this.clock_?.remove();
      this.clock_ = null;
      return;
    }
    this.clock_ ??= el('div', 'zw-clock zw-pill', this.top);
    const s = Math.ceil(left);
    const words = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    if (this.clock_.textContent !== words) this.clock_.textContent = words;
    this.clock_.classList.toggle('soon', left <= 10 && left > 0);
  }
  points(name: string, how: { value: number; words: string; of?: number; icon?: string } | null) {
    const was = this.counts.get(name);
    if (!how) {
      was?.el.remove();
      this.counts.delete(name);
      return;
    }
    const shown = `${Math.round(how.value * 10) / 10}`;
    if (!was) {
      const it = el('div', 'zw-count zw-pill', this.top);
      it.innerHTML = glyph(glyphOf(how.icon ?? name));
      const [b, small] = [el('b', '', it, shown), el('small', '', it)];
      this.counts.set(name, { el: it, b, small, value: how.value });
      small.textContent = how.of ? `/ ${how.of}` : '';
      it.setAttribute('role', 'status');
      it.setAttribute('aria-label', `${how.words}: ${shown}`);
      return;
    }
    was.small.textContent = how.of ? `/ ${how.of}` : '';
    if (was.value === how.value) return;
    was.b.textContent = shown;
    was.el.setAttribute('aria-label', `${how.words}: ${shown}`);
    if (how.value > was.value) {
      was.el.classList.remove('up');
      void was.el.offsetWidth;
      was.el.classList.add('up');
    }
    was.value = how.value;
  }
  places(rows: Parameters<Face['places']>[0], face: (look: string) => Promise<string>) {
    if (!rows || rows.length < 2) {
      this.list?.remove();
      this.list = null;
      return;
    }
    if (!this.list) {
      this.list = el('ol', 'zw-list zw-pill');
      this.top.after(this.list);
    }
    this.list.textContent = '';
    for (const r of rows.slice(0, 8)) {
      const li = el('li', r.me ? 'me' : '', this.list);
      this.portrait(el('i', '', li), r.color, () => face(r.look));
      el('span', '', li, r.name);
      el('b', '', li, r.value);
    }
  }
  /** Their colour, and in it their face as soon as it is drawn. */
  private portrait(it: HTMLElement, color: string | null, face: () => Promise<string>) {
    if (color) it.style.background = color;
    void face().then((is) => {
      if (!is) return;
      const picture = el('img', '', it);
      picture.alt = '';
      picture.src = is;
    });
  }
  arrow(id: string, to: { at: [number, number, number]; words: string; look?: string } | null, face?: () => Promise<string>) {
    const was = this.arrows.get(id);
    if (!to) {
      was?.el.remove();
      this.arrows.delete(id);
      return;
    }
    if (was && was.look === to.look && was.words === to.words) {
      was.at = to.at;
      return;
    }
    // It says something else now, or whom it is about has another face.
    was?.el.remove();
    const it = el('div', 'zw-arrow', this.root);
    it.innerHTML = glyph('arrow');
    if (face) this.portrait(el('i', '', it), null, face);
    if (to.words) el('span', '', it, to.words);
    this.arrows.set(id, { el: it, at: to.at, look: to.look, words: to.words });
  }
  /** The picture closes on the person and opens again. */
  wipe() {
    this.wipe_.classList.remove('on');
    void this.wipe_.offsetWidth;
    this.wipe_.classList.add('on');
  }
  /** Out of the round, or only watching. */
  /** Whom one is watching, and until when. */
  outside(words: string | null, small = '') {
    if (words === null) {
      this.out?.remove();
      this.out = null;
    } else if (!this.out) {
      this.out = el('div', 'zw-out', this.root);
      const it = el('span', 'zw-pill', this.out, words);
      el('small', '', it);
      this.tell(small ? `${words}. ${small}` : words);
    }
    if (words === null) return;
    const [name, more] = [this.out!.firstElementChild!.firstChild!, this.out!.querySelector('small')!];
    if (name.textContent !== words) name.textContent = words;
    if (more.textContent !== small) more.textContent = small;
  }

  // ---- what follows a place of the world

  /** A name, or a thing that speaks. */
  tag(how: Omit<Tag, 'el' | 'until'>): Tag {
    const it: Tag = { ...how, el: el('div', 'zw-tag'), until: 0 };
    if (how.name && !how.mine) el('span', '', it.el, how.name);
    this.root.insertBefore(it.el, this.root.firstChild);
    this.tags.add(it);
    return it;
  }
  say(tag: Tag, words: string, seconds = 2.2 + words.length * 0.05) {
    tag.talk?.remove();
    const it = (tag.talk = el('div', 'zw-talk', tag.el, words));
    tag.until = performance.now() + seconds * 1000;
    this.tell(tag.name ? `${tag.name}: ${words}` : words);
    return it;
  }
  untag(tag: Tag) {
    this.tags.delete(tag);
    tag.el.remove();
  }

  /** Each picture: everything that is tied to a place goes there. */
  update(see: (at: [number, number, number]) => Spot, wide: number, high: number) {
    const now = performance.now();
    for (const t of this.tags) {
      if (t.talk && now > t.until) {
        this.away(t.talk);
        t.talk = undefined;
      }
      const p = see(t.at());
      const far = t.talk ? t.near * 1.6 : t.near;
      const much = p.front ? Math.min(1, Math.max(0, (far - p.far) / t.fades)) : 0;
      const { style } = t.el;
      style.opacity = much.toFixed(2);
      style.visibility = much > 0.01 ? 'visible' : 'hidden';
      if (much <= 0.01) continue;
      // Whoever speaks at the edge of the screen is still read whole.
      const half = t.talk ? Math.min(t.talk.offsetWidth / 2 + 8, wide / 2) : 0;
      const x = Math.min(wide - half, Math.max(half, p.x));
      style.transform = `translate(${x.toFixed(1)}px,${Math.max(t.talk ? 74 : 0, p.y).toFixed(1)}px) scale(${Math.min(1.08, Math.max(0.72, 1.28 - p.far * 0.04)).toFixed(3)})`;
      // Whoever is nearer is in front, and all of them are behind the buttons.
      style.zIndex = String(-1 - Math.min(999, Math.round(p.far * 10)));
    }
    for (const { el: it, at } of this.arrows.values()) {
      const p = see(at);
      const [mx, my] = [wide / 2, high / 2];
      const inside = p.front && p.x > 40 && p.x < wide - 40 && p.y > 90 && p.y < high - 120;
      let [dx, dy] = [p.x - mx, p.y - my];
      if (!p.front) [dx, dy] = [-dx, Math.abs(dy) + 200];
      const k = Math.min((mx - 42) / Math.max(1, Math.abs(dx)), (my - 130) / Math.max(1, Math.abs(dy)));
      const [x, y] = inside ? [p.x, p.y - 46] : [mx + dx * k, my + dy * k];
      it.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      (it.firstElementChild as SVGElement).style.transform = `rotate(${inside ? 180 : ((Math.atan2(dx, -dy) * 180) / Math.PI).toFixed(0)}deg)`;
      it.style.opacity = p.front && p.far < 5 ? '0' : '1';
    }
  }
}
