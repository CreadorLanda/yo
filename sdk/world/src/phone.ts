import type { Zwo } from '@zwosocial/games';
import { WebGLRenderer } from 'three';
import type { Playing } from './api.ts';
import { CSS } from './css.ts';
import type { Face } from './face.ts';
import { Faces } from './faces.ts';
import type { Game } from './game.ts';
import { el, Hands } from './hands.ts';
import type { Item } from './item.ts';
import type { V3 } from './piece.ts';
import { Quality } from './quality.ts';
import { ASKED, Beat, strength } from './strength.ts';
import { boxOf, high, isTurned, lay, stands, wide } from './page.ts';
import type { Cast } from './seen.ts';
import type { Somebody } from './somebody.ts';
import { Sound } from './sound.ts';
import { View, type Lent } from './view.ts';
import { Written, type Tag } from './words.ts';

/** A phone around a world: its picture, its words, its hands and its sound, and the pace of all of them. */
const NAMES = { near: 24, fades: 9 };
/** What a phone is told by the app, or by whoever stands in for it. */
export type Around = Pick<Zwo, 'pt' | 'calm' | 'theme' | 'mix' | 'on' | 'haptic' | 'paused'> & Partial<Pick<Zwo, 'insets' | 'storage'>>;
/** The part that decides says it as soon as it happens, and the phone may not have made its picture yet. */
type Later = (() => void)[];
const FIRST = 2;
/** Where a phone keeps how its person holds it, among what the game keeps. */
const LIES = 'zw.lies';

export class Phone implements Face {
  readonly root: HTMLElement;
  readonly gl: WebGLRenderer;
  readonly sound_ = new Sound();
  private readonly faces: Faces;
  view: View | null = null;
  private readonly words: Written;
  private readonly hands: Hands;
  private readonly quality: Quality;
  private readonly beat: Beat;
  /** Painted the short way, from the beginning. */
  private readonly lite: boolean;
  private readonly tags = new Map<Somebody, Tag>();
  private readonly bubbles = new Map<Item, Tag>();
  private readonly loops = new Map<Item, Playing>();
  private readonly later: Later = [];
  private readonly ends: (() => void)[] = [];
  private game!: Game;
  private asked = 0;
  private last = 0;
  private begun = 0;
  private paused = false;
  private lost = false;
  private over = false;
  private pictures = 0;
  /** There is something to see. The second picture is the first one with its shadows. */
  seen: () => void = () => {};
  /** Gives the camera back as it was before the podium. */
  private podium_: (() => void) | null = null;
  /** Whom somebody without a body looks after. */
  private after: Somebody | null = null;
  private long = 0;
  /** They play with the phone lying down. */
  private lain = false;

  constructor(
    private readonly zwo: Around,
    canvas: HTMLCanvasElement | undefined,
    private readonly bare: boolean,
    /** A picture that is already being drawn, for one that begins in the middle of it and gives it back. */
    private readonly given: { gl: WebGLRenderer; lent: Lent } | null = null,
    cast: Cast | null = null,
    /** The person may lay the page down. */
    private readonly turns = false,
  ) {
    if (!document.getElementById('zw-css')) {
      const style = el('style', '', document.head, CSS);
      style.id = 'zw-css';
    }
    const it = canvas ?? el('canvas', '', document.body);
    if (!canvas) {
      this.ends.push(() => it.remove());
      it.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;display:block;touch-action:none;outline:none';
      Object.assign(document.body.style, { margin: '0', overflow: 'hidden', overscrollBehavior: 'none' });
    }
    this.root = el('div', `zw${zwo.calm ? ' calm' : ''}`, it.parentElement ?? document.body);
    if (canvas) this.root.style.position = 'absolute';
    this.gl = given?.gl ?? new WebGLRenderer({ canvas: it, antialias: true, powerPreference: 'high-performance', stencil: false });
    const asked = ASKED[strength(this.gl.getContext())];
    this.lite = asked.lite;
    this.quality = new Quality(Math.min(globalThis.devicePixelRatio || 1, asked.sharp), asked.detail, asked.fps);
    this.beat = new Beat(asked.fps);
    this.faces = new Faces(this.gl, cast);
    this.wear();
    this.words = new Written(this.root, zwo.pt);
    this.hands = new Hands(this.root, zwo.pt, {
      look: (a, b) => this.view?.eyes.turn(a, b),
      tap: (x, y) => this.tap(x, y),
      zoom: (much) => this.zoom(much),
      act: () => this.game.pressAct(),
      button: (id) => this.game.pressButton(id),
      move: (move) => this.game.play(this.game.me, move),
      phrase: (n) => this.game.sayPhrase(n),
      woke: () => this.sound_.wake(),
    });
    if (bare) this.hands.show(false);
    if (turns && !canvas) this.hands.turns(() => this.lies(!isTurned()));
  }
  private get canvas() {
    return this.gl.domElement;
  }

  /** The colours of the theme that are seen through, for the style of `css.ts`. */
  private wear() {
    const { theme, mix } = this.zwo;
    const three = (css: string) => {
      const n = parseInt(css.slice(1), 16);
      return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
    };
    const { style } = this.root;
    const put = (name: string, v: string) => style.setProperty(name, v);
    put('--zw-glass', `rgba(${three(theme.ground)},${theme.dark ? 0.76 : 0.86})`);
    put('--zw-veil', theme.dark ? 'rgba(255,255,255,.2)' : `rgba(${three(mix(theme.main, theme.ground, 0.25))},.2)`);
    put('--zw-shine', theme.dark ? 'rgba(255,255,255,.1)' : 'rgba(255,255,255,.75)');
    put('--zw-dusk', theme.dark ? 'rgba(0,0,0,.42)' : `rgba(${three(mix(theme.ink, theme.main, 0.3))},.24)`);
    put('--zw-gold', theme.dark ? theme.pop : mix(theme.pop, theme.ink, 0.28));
    put('--zw-on-pop', mix(theme.pop, '#000000', 0.8));
  }

  /** Everything is in place: the picture is made, and what was said before it is shown. */
  begin(game: Game) {
    this.game = game;
    const { zwo } = this;
    this.view = new View(this.gl, game, zwo.theme, zwo.calm, this.given?.lent);
    this.view.detail(this.quality.detail, this.lite);
    this.view.stepped = (who, at, hard) => {
      this.sound_.step(game.walkedOn({ x: at[0], y: at[1], z: at[2] }), at, hard * (who.isMe ? 1 : 0.6));
      if (game.waterAt({ x: at[0], y: at[1], z: at[2] }) !== null) this.view!.wet(at, 0.4);
    };
    this.view.thunder = (far) => this.sound_.thunder(far);
    game.camera = this.view.eyes;
    game.scene = this.view.scene;
    game.camera3 = this.view.camera;
    game.renderer = this.gl;
    for (const who of game.everybody) this.name(who);
    for (const item of game.items) this.hum(item);
    this.later.splice(0).forEach((it) => it());
    const on = (to: EventTarget, event: string, hear: (e: Event) => void) => {
      to.addEventListener(event, hear);
      this.ends.push(() => to.removeEventListener(event, hear));
    };
    on(window, 'resize', () => this.fit());
    if (this.turns) this.ends.push(zwo.on('insets', () => this.fit()), () => lay(false));
    on(this.canvas, 'webglcontextlost', (e) => {
      e.preventDefault();
      this.lost = true;
    });
    on(this.canvas, 'webglcontextrestored', () => {
      // The graphics card forgot everything, and three.js gives it back what it knows. What was painted by hand is painted again.
      this.lost = false;
      this.faces.forget();
      this.view?.again();
    });
    this.ends.push(
      zwo.on('pause', () => this.rest(true)),
      zwo.on('resume', () => this.rest(false)),
      zwo.on('theme', () => {
        this.wear();
        this.view?.again(this.zwo.theme);
      }),
    );
    if (this.turns) this.lain = zwo.storage?.get(LIES, false) === true;
    this.fit();
    this.view.eyes.behind({ ...game.me.seen, size: 1, stands: true });
    if (zwo.paused) this.rest(true);
    this.begun = this.last = performance.now();
    this.asked = requestAnimationFrame(this.frame);
  }
  /** The page is laid down, or stands again, and the phone remembers it for the next time. */
  private lies(yes: boolean) {
    this.lain = yes;
    this.zwo.storage?.set(LIES, yes);
    this.hands.rest();
    this.fit();
  }
  private fit() {
    if (this.turns) {
      lay(this.lain, this.zwo.insets);
      this.hands.turned(stands(), isTurned());
    }
    this.root.classList.toggle('wide', wide() > high());
    this.root.style.setProperty('--zw-w', `${wide()}px`);
    const box = this.canvas.parentElement === document.body ? { width: wide(), height: high() } : boxOf(this.canvas);
    if (box.width < 2 || box.height < 2) return;
    this.view?.size(box.width, box.height, this.quality.sharp);
    this.hands.resize();
  }
  private rest(yes: boolean) {
    this.paused = yes;
    this.sound_.hush(yes);
    this.hands.rest();
    if (yes) return;
    this.last = performance.now();
    if (!this.asked && this.begun && !this.over) this.asked = requestAnimationFrame(this.frame);
  }

  private readonly frame = (now: number) => {
    this.asked = 0;
    if (this.over) return;
    // The first ones are drawn whatever happens: the app may put a question over a world that has just opened, and behind it there
    // is a place and not a hole. After that nobody asks for more while it is paused, and the phone can sleep.
    if (this.paused && this.pictures >= FIRST) return;
    this.asked = requestAnimationFrame(this.frame);
    if (!this.beat.turn(now)) return;
    const ms = now - this.last;
    this.last = now;
    if (this.lost || !this.view) return;
    const dt = Math.min(0.1, Math.max(0.001, ms / 1000));
    this.long += dt;
    const { game, view } = this;
    this.pictures++;
    // The first ones make the shaders and the shadows, and say nothing of how fast this phone is. A canvas of another size is
    // empty, so it changes here, right before it is drawn on, or everybody would see it flash. A very slow
    // phone does not wait for all of them.
    if ((this.pictures > 31 || (this.pictures > 8 && now - this.begun > 4000)) && this.quality.frame(ms)) {
      this.beat.fps = this.quality.fps;
      view.detail(this.quality.detail, this.lite);
      this.fit();
    }
    if (!game.begun) game.begin();
    this.wish(dt);
    const much = game.advance();
    for (const who of game.everybody) who.see(game.clockNow, much, dt);
    game.frame(dt);
    const subject = this.subject();
    this.faces.step();
    view.draw(much, dt, subject);
    const { width, height } = boxOf(this.canvas);
    this.words.update((at) => view.spot(at), width, height);
    this.listen(subject);
    if (this.pictures === FIRST) this.seen();
  };
  /** What is wanted, turned the way that the camera looks. */
  private wish(dt: number) {
    const { x, y, jump } = this.hands.read(dt);
    const { wish } = this.game.me;
    const a = (this.view!.eyes.ahead * Math.PI) / 180;
    // To the right of who looks to +z is -x.
    wish.x = Math.sin(a) * y - Math.cos(a) * x;
    wish.z = Math.cos(a) * y + Math.sin(a) * x;
    wish.jump = jump;
  }
  /** Whom the picture is about: oneself, or for whoever is out or only watches, one of the others. */
  private subject(): Somebody {
    const { game } = this;
    const { me } = game;
    const asked = this.view!.eyes.who as Somebody | null;
    if (asked && [...game.everybody].includes(asked)) return asked;
    const outside = game.shared.watching || (me.isOut && [...game.everybody].some((p) => p !== me && p.counts && !p.isOut));
    if (!outside) {
      if (this.after) this.words.outside(null);
      this.root.classList.remove('outside');
      this.after = null;
      return me;
    }
    const all = [...game.everybody].filter((p) => p !== me && !p.isOut && p.counts);
    if (!this.after || !all.includes(this.after)) this.after = all[0] ?? null;
    if (!this.after) return me;
    // There is nobody to move, so there is nothing for the thumbs. A touch goes on to the next one.
    this.root.classList.add('outside');
    this.words.outside(this.zwo.pt ? `A ver ${this.after.name}` : `Watching ${this.after.name}`, game.waits ? game.words(game.waits) : '');
    return this.after;
  }
  private listen(subject: Somebody) {
    const { eyes, camera } = this.view!;
    const { sound_, game } = this;
    sound_.hear(camera.position, eyes.ahead);
    const { seen } = subject;
    const speed = Math.hypot(seen.vx, seen.vy, seen.vz);
    if (this.pictures % 6 === 0) {
      sound_.around(game.sky_.wind * 1.1 + Math.max(0, seen.floor - 4) * 0.03 + Math.max(0, speed - 7) * 0.05, this.view!.shore([seen.x, seen.y, seen.z]), this.long);
      const item = game.byId(subject.kept.r?.[0]);
      const kind = item?.what.rides?.kind ?? null;
      sound_.engine(kind, kind ? Math.min(1, Math.hypot(seen.vx, seen.vz) / (item!.what.rides!.speed || 1)) : 0);
    }
  }
  private zoom(much: number) {
    const { eyes } = this.view!;
    if (eyes.mode === 'follow') eyes.nearer(much);
  }
  /** A touch on something in the world: a bell that is near is rung, and whoever watches goes to the next one. */
  private tap(x: number, y: number) {
    const { game, view } = this;
    if (this.after) {
      const all = [...game.everybody].filter((p) => p !== game.me && !p.isOut && p.counts);
      this.after = all[(all.indexOf(this.after) + 1) % all.length] ?? null;
      return;
    }
    const { from, to } = view!.way(x, y);
    game.tapped({ x: from[0], y: from[1], z: from[2] }, { x: to[0], y: to[1], z: to[2] });
  }

  // ---- what the part that decides tells

  /** As soon as there is a picture. */
  private do(it: () => void) {
    if (this.view) it();
    else this.later.push(it);
  }
  /** What a thing sounds like all the time. */
  private hum(item: Item) {
    const { sound } = item.what;
    this.loops.get(item)?.stop();
    this.loops.delete(item);
    if (sound && !item.gone) this.wakes(item, sound.file, sound.near);
  }
  /** Its sound begins once there may be sound at all. */
  private wakes(item: Item, file: string, near = 12) {
    const at = item.top;
    const how = { at, near, loop: true, loud: 1 };
    this.loops.set(item, { stop() {}, loud() {} });
    const look = () => {
      if (item.gone || this.over) return;
      const it = this.sound_.play(file, how);
      if (this.sound_.on) this.loops.set(item, it);
      else setTimeout(look, 400);
    };
    look();
  }
  add(item: Item) {
    if (this.view) {
      this.view.add(item);
      this.hum(item);
    }
  }
  dress(item: Item) {
    this.view?.dress(item);
  }
  drop(item: Item) {
    this.view?.remove(item);
    this.loops.get(item)?.stop();
    this.loops.delete(item);
    this.bubble(item, null);
  }
  private name(who: Somebody) {
    if (this.tags.has(who) || this.bare) return;
    this.tags.set(
      who,
      this.words.tag({
        at: () => {
          const top = this.view?.body(who)?.top;
          return top ? [top.x, top.y + 0.14, top.z] : [who.seen.x, who.seen.y + 1.8, who.seen.z];
        },
        name: who.name,
        color: who.color,
        near: NAMES.near,
        fades: NAMES.fades,
        mine: who.isMe,
      }),
    );
  }
  join(who: Somebody) {
    if (!this.view) return;
    this.view.join(who);
    this.name(who);
  }
  change(who: Somebody) {
    this.view?.change(who);
  }
  leave(who: Somebody) {
    this.view?.leave(who);
    const tag = this.tags.get(who);
    if (tag) this.words.untag(tag);
    this.tags.delete(who);
  }

  puff(...given: Parameters<Face['puff']>) {
    this.view?.puff(...given);
  }
  get audio() {
    return this.sound_.own;
  }
  sound(name: string, { on, ...how }: Parameters<Face['sound']>[1] = {}): Playing {
    return this.sound_.play(name, on ? { ...how, at: on.top } : how);
  }
  music(file: string | null, loud: number) {
    this.sound_.music(file, loud);
  }
  haptic(kind: 'light' | 'firm' | 'win') {
    this.zwo.haptic(kind);
  }
  shake(much: number) {
    this.view?.eyes.shake(much);
  }
  wipe() {
    this.words.wipe();
  }
  say(who: Somebody, words: string) {
    this.do(() => {
      const tag = this.tags.get(who);
      if (tag) this.words.say(tag, words);
      this.view!.body(who)?.talk(Math.min(3, 0.5 + words.length * 0.05));
    });
  }
  play(who: Somebody, move: Parameters<Face['play']>[1]) {
    this.do(() => this.view!.body(who)?.play(move));
  }
  mood(who: Somebody, mood: Parameters<Face['mood']>[1]) {
    this.do(() => this.view!.body(who)?.mood(mood));
  }
  landed(who: Somebody, from: number) {
    const { view } = this;
    if (!view) return;
    view.body(who)?.land(from);
    const { seen } = who;
    if (from > 0.8) {
      view.puff('dust', [seen.x, seen.y, seen.z], { much: Math.min(1.4, 0.3 + from * 0.2) });
      this.sound_.play('land', { at: [seen.x, seen.y, seen.z], loud: Math.min(1, 0.25 + from * 0.14) });
    }
  }
  wet(at: V3, much: number) {
    this.view?.wet(at, much);
  }
  title(words: string, small: string, seconds: number) {
    this.words.title(words, small, seconds);
  }
  message(words: string, seconds: number) {
    this.words.message(words, seconds);
  }
  count(left: number) {
    this.words.count(left);
  }
  clock(left: number | null) {
    this.words.clock(left);
  }
  points(...given: Parameters<Face['points']>) {
    if (!this.bare) this.words.points(...given);
  }
  arrow(id: string, to: Parameters<Face['arrow']>[1]) {
    this.words.arrow(id, to, to?.look ? () => this.portrait(to.look!) : undefined);
  }
  places(rows: Parameters<Face['places']>[0]) {
    this.words.places(rows, (look) => (look ? this.portrait(look) : Promise.resolve('')));
  }
  portrait(look: string) {
    return this.faces.of(look);
  }
  bubble(item: Item, words: string | null) {
    const was = this.bubbles.get(item);
    if (words === null) {
      if (was) this.words.untag(was);
      this.bubbles.delete(item);
    } else if (!was) {
      const tag = this.words.tag({ at: () => [item.is.x, item.is.y + item.model.size[1] * item.size[1] + 0.25, item.is.z], near: 30, fades: 6 });
      this.words.say(tag, words, 1e6);
      this.bubbles.set(item, tag);
    }
  }
  act(what: Parameters<Face['act']>[0]) {
    this.hands.act(what);
  }
  button(id: string, how: Parameters<Face['button']>[1]) {
    this.hands.button(id, how);
  }
  phrases(all: readonly string[]) {
    this.hands.phrases(all);
  }
  /** The winners from the front, all three of them on the screen. */
  podium(who: readonly Somebody[] | null, turn: number, words?: { big: string; small: string } | null) {
    this.do(() => {
      const { eyes } = this.view!;
      this.podium_?.();
      this.podium_ = null;
      if (!who || !who.length) return;
      const [first, ...rest] = who;
      this.podium_ = eyes.keeps();
      eyes.follow({ who: first, far: wide() < high() ? 7.4 : 5.6, high: 0.7 });
      eyes.front(turn);
      if (words) this.words.title(words.big, words.small, 5, true);
      else this.words.title(this.zwo.pt ? `${first.name} ganhou` : `${first.name} won`, rest.length ? rest.map((p, i) => `${i + 2}. ${p.name}`).join('  ·  ') : '', 5, true);
      // They are put on their steps first, and on the other phones it takes a moment to be seen.
      setTimeout(() => {
        if (!this.podium_ || this.over) return;
        for (const p of who) this.view!.puff('confetti', [p.seen.x, p.seen.y + 2, p.seen.z], { much: p === first ? 1.5 : 0.7 });
        for (const p of this.game.everybody) if (who.includes(p) || (!p.isOut && !p.isBot)) this.play(p, p === first ? 'cheer' : who.includes(p) ? 'wave' : 'clap');
        this.mood(first, 'happy');
      }, 450);
    });
  }
  sky(sky: Parameters<Face['sky']>[0]) {
    this.view?.sky(sky);
  }
  land(shaped: boolean) {
    if (shaped) this.view?.shaped();
    else this.view?.again();
  }

  close() {
    this.over = true;
    cancelAnimationFrame(this.asked);
    for (const end of this.ends) end();
    this.hands.drop();
    this.sound_.drop();
    this.faces.drop();
    this.view?.close();
    if (!this.given) this.gl.dispose();
    this.root.remove();
  }
}
