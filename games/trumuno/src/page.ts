// The page around the match: words, the finger, the bottle caps, what is kept, and
// the way back to the conversation.
import { Vector3, WebGLRenderer } from 'three';
import { mix, wear } from '../../sdk/color';
import { Sharp } from '../../sdk/sharp';
import { zwo } from '../../sdk/zwo';
import { Aim } from './aim';
import { RUN_UP, SCENE, thread } from './cover';
import { weave } from './letters';
import { LEVELS } from './levels';
import { Match, type Aim as Goalkind, type Level, type Said } from './match';
import { cues, pack, PASSES, settle, unpack } from './message';
import { arc, at, makePath, R, type Path } from './path';
import { clamp, smooth } from './shape';
import { Sound } from './sound';
import { View } from './view';

/** Set by the build: true on a page of one's own, false in what is published. */
declare const DEV: boolean;
const q = new URLSearchParams(location.search);
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const SAY = {
  pt: {
    why: {
      saved: 'Defesa',
      blocked: 'Cortaram',
      wide: 'Ao lado',
      over: 'Por cima',
      post: 'No poste',
      lost: 'Fora',
      short: 'Faltou força',
      goat: 'Foi no cabrito',
    },
    aim: { goal: 'Golo', bend: 'Em arco', corner: 'No canto', first: 'À primeira', post: 'No poste', tyre: 'No pneu' },
    goal: 'GoLo',
    next: 'Próxima',
    again: 'Outra vez',
    send: 'Enviar',
    sent: 'Enviado',
    plays: 'Jogadas',
    close: 'Fechar',
    paused: 'Em pausa',
    go: 'Toca para continuar',
    from: (n: string) => `${n} marcou assim`,
    yours: 'Agora tu',
    more: (n: string) => `Fizeste melhor do que ${n}`,
    same: (n: string) => `Igualaste ${n}`,
    less: (n: string) => `${n} fez melhor`,
    caps: (n: number) => (n === 1 ? '1 rolha' : `${n} rolhas`),
    won: (yes: boolean) => (yes ? ', ganha' : ', por ganhar'),
    skip: 'Passar à frente',
    none: 'Este telemóvel não consegue abrir o jogo.',
    list: (n: number, m: number) => `Jogadas, ${n} de ${m} rolhas`,
    play: (n: number) => `Jogada ${n}`,
  },
  en: {
    why: {
      saved: 'Saved',
      blocked: 'Blocked',
      wide: 'Wide',
      over: 'Over',
      post: 'Off the post',
      lost: 'Out',
      short: 'Too soft',
      goat: 'Hit the goat',
    },
    aim: { goal: 'Goal', bend: 'Bent it', corner: 'Top corner', first: 'First try', post: 'Off the post', tyre: 'Through it' },
    goal: 'GoAL',
    next: 'Next',
    again: 'Again',
    send: 'Send',
    sent: 'Sent',
    plays: 'Plays',
    close: 'Close',
    paused: 'Paused',
    go: 'Tap to go on',
    from: (n: string) => `${n} scored like this`,
    yours: 'Your turn',
    more: (n: string) => `You did better than ${n}`,
    same: (n: string) => `You matched ${n}`,
    less: (n: string) => `${n} did better`,
    caps: (n: number) => (n === 1 ? '1 cap' : `${n} caps`),
    won: (yes: boolean) => (yes ? ', won' : ', not yet'),
    skip: 'Skip this one',
    none: 'This phone cannot open the game.',
    list: (n: number, m: number) => `Plays, ${n} of ${m} caps`,
    play: (n: number) => `Play ${n}`,
  },
};

const capShape = (r: number) => {
  let d = '';
  for (let i = 0; i <= 126; i++) {
    const a = (i / 126) * Math.PI * 2,
      k = r * (1 + 0.045 * Math.cos(a * 21));
    d += `${i ? 'L' : 'M'}${(k * Math.sin(a)).toFixed(2)} ${(-k * Math.cos(a)).toFixed(2)}`;
  }
  return d + 'Z';
};
const RIM = capShape(28),
  DIA = 'M-2 -12h4v3h3v3h3v3h3v6h-3v3h-3v3h-3v3h-4v-3h-3v-3h-3v-3h-3v-6h3v-3h3v-3h3z';
/** A bottle cap, seen from above, with the shape from the wall or a number on it. */
const cap = (on: boolean, inside = '') =>
  `<svg viewBox="-32 -32 64 64" class="cap${on ? ' on' : ''}" aria-hidden="true"><path class="rim" d="${RIM}"/>${on ? '<circle class="lip" r="21.5"/><path class="shine" d="M-15.5 -11.5A19.5 19.5 0 0 1 6 -18.6"/>' : ''}${inside || `<path class="dia" d="${DIA}"/>`}</svg>`;

// Three.js only tidies up with these two, and a web view from before 2020 has neither.
globalThis.FinalizationRegistry ??= class {
  register() {}
  unregister() {}
} as never;
globalThis.WeakRef ??= class {
  constructor(private it: object) {}
  deref() {
    return this.it;
  }
} as never;

async function open() {
  await zwo.ready();
  const say = SAY[zwo.pt ? 'pt' : 'en'],
    k = zwo.pt ? 0 : 1,
    root = document.documentElement,
    canvas = $<HTMLCanvasElement>('street'),
    still = DEV && (q.has('still') || q.has('cover'));
  root.lang = zwo.pt ? 'pt' : 'en';
  $('send').hidden = !zwo.canShare;
  let gl: WebGLRenderer;
  try {
    gl = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: still });
  } catch {
    $('word').textContent = say.none;
    root.dataset.at = 'none';
    zwo.painted();
    zwo.waits(true);
    return;
  }
  const sound = new Sound();
  sound.off = still || (DEV && q.has('mute'));

  // ---- what is kept
  const kept = zwo.storage.get<Record<string, number[]>>('caps', {});
  let open0 = zwo.storage.get('open', 1);
  const total = () => Object.values(kept).reduce((a, c) => a + c.filter(Boolean).length, 0);
  const brought = unpack(zwo.start?.data),
    friend = zwo.start?.from || (zwo.pt ? 'Alguém' : 'Someone');

  // ---- the picture
  let view = new View(gl, zwo.theme),
    aim = new Aim(view.cam),
    sharp = new Sharp(Math.min(devicePixelRatio || 1, 2), 0.9);
  view.film.calm = zwo.calm;
  const fit = () => view.size(innerWidth, innerHeight, sharp.now);
  fit();
  const dress = () => {
    const l = view.look,
      s = root.style,
      i = zwo.insets;
    const [lit, deep] = [mix(l.gold, l.paper, 0.18), mix(l.gold, l.ink, 0.28)];
    wear(s, { accent: l.gold, 'accent-lit': lit, 'accent-deep': deep, ink: l.ink, paper: l.paper, main: l.main });
    s.setProperty('--top', `${i.top}px`);
    s.setProperty('--bottom', `${i.bottom}px`);
    root.dataset.dark = String(l.dark);
  };
  dress();

  // ---- the match
  let level = brought?.level ?? LEVELS[clamp(Number((DEV && q.get('n')) || open0) - 1, 0, LEVELS.length - 1)],
    tries = 0,
    touching = false,
    since = 0,
    caps: boolean[] = [],
    missed = 0;
  let mode: 'play' | 'friend' | 'again' = brought ? 'friend' : 'play',
    stage = 0;
  let m = new Match(level, (e) => hear(e)),
    shown = m;
  const text = (id: string, v: string) => {
    const el = $(id);
    if (el.textContent !== v) el.textContent = v;
  };
  const setAt = (v: string) => {
    root.dataset.at = v;
  };

  const word = (v: string, woven = false) => {
    const el = $('word');
    el.className = woven ? 'woven' : v ? 'said' : '';
    el.removeAttribute('aria-label');
    if (!woven) {
      el.textContent = v;
      return;
    }
    const w = weave(v);
    el.setAttribute('aria-label', v.toUpperCase());
    el.innerHTML = `<svg viewBox="-1 -1 ${w.w + 3} 12" aria-hidden="true">${[1, 0].map((s) => w.cells.map((c) => `<rect class="${s ? 'back' : 'front'}" x="${c.x + s}" y="${c.y + s}" width="${c.w + 0.03}" height="1.03" style="--d:${c.n * 60 + c.y * 14}ms"/>`).join('')).join('')}</svg>`;
  };
  const header = () => {
    $('no').innerHTML = cap(true, `<text y="8" text-anchor="middle">${level.id}</text>`);
    text('name', level.name[k]);
    $('aims').innerHTML = level.aims
      .map((a, i) => `<span class="${kept[level.id]?.[i] ? 'on' : ''}"><u></u>${say.aim[a as Goalkind]}</span>`)
      .join('');
    $('all').innerHTML = `${cap(true)}<b>${total()}</b>`;
    $('all').setAttribute('aria-label', say.list(total(), LEVELS.length * 3));
  };

  const begin = (l: Level, how: 'open' | 'cut' | 'fly') => {
    delete root.dataset.again;
    level = l;
    mode = 'play';
    m = shown = new Match(l, (e) => hear(e));
    view.set(m);
    view.film.go(how === 'open' ? 'open' : 'aim', how === 'fly' ? 0.9 : 0);
    since = 0;
    stage = 0;
    idle = 0;
    word('');
    header();
    setAt('aim');
    $('skip').hidden = missed < 4 || level.id === LEVELS.length;
    root.toggleAttribute('data-first', how === 'open');
  };
  /** The goal of whoever sent it, before the turn of whoever got it. */
  const friendly = () => {
    level = brought!.level;
    mode = 'friend';
    m = shown = new Match(level, (e) => hear(e));
    m.script = cues(brought!.lines);
    let i = 0;
    while (m.ticks < brought!.lines[0].t - 90 && i++ < 72000) m.step(1 / 120);
    view.set(m);
    view.film.go('aim');
    since = 0;
    stage = 0;
    header();
    setAt('friend');
    text('who', say.from(friend));
  };

  const hear = (e: Said) => {
    if (mode !== 'again') {
      if (e.kind === 'strike') {
        sound.breath(false);
        sound.kick(clamp((m.path!.speed - 12) / 16));
        zwo.haptic('firm');
      } else if (e.kind === 'received') sound.touch(0.6);
      else if (e.kind === 'bounce') sound.touch(clamp(e.v / 7));
      else if (e.kind === 'post') {
        sound.post();
        zwo.haptic('firm');
      } else if (e.kind === 'save' || e.kind === 'block') {
        sound.slap();
        zwo.haptic('light');
      } else if (e.kind === 'land') sound.fall();
      else if (e.kind === 'goat') {
        sound.bleat();
        zwo.haptic('firm');
      } else if (e.kind === 'tyre') {
        sound.rubber();
        zwo.haptic('light');
      }
    }
    view.hear(e, shown);
    if (e.kind === 'strike') view.film.go(mode === 'again' && look === 1 ? 'above' : mode === 'again' && look === 0 ? 'side' : 'follow');
    else if (e.kind === 'received') {
      view.film.go('aim', 0.5);
      if (mode === 'play') setAt('aim');
      idle = 0;
    } else if (e.kind === 'goal') {
      view.film.go('net');
      since = 0;
      stage = 0;
      if (mode !== 'again') {
        sound.net();
        sound.goal();
        zwo.haptic('win');
        caps = e.caps.map((c, i) => c && (level.aims[i] !== 'first' || tries === 0));
        setAt('goal');
        word(say.goal, true);
      }
    } else if (e.kind === 'miss' && mode === 'friend') {
      // Another phone may count the last decimal otherwise. Nothing is said of it: it is your turn.
      since = 0;
      stage = 9;
      text('who', say.yours);
    } else if (e.kind === 'miss' && mode !== 'again') {
      since = 0;
      stage = 0;
      sound.oh();
      tries++;
      missed++;
      setAt('miss');
      word(say.why[e.why]);
    }
  };

  // ---- the end of a play
  let look = 0;
  const finish = () => {
    const had = kept[level.id] ?? [0, 0, 0],
      now = level.aims.map((_, i) => (had[i] || (caps[i] ? 1 : 0)) as number);
    kept[level.id] = now;
    zwo.storage.set('caps', kept);
    unlock();
    missed = 0;
    const got = caps.filter(Boolean).length;
    $('caps').innerHTML = level.aims
      .map(
        (a, i) =>
          `<li${caps[i] ? '' : ' class="no"'} style="--i:${i}">${cap(caps[i])}<span>${say.aim[a as Goalkind]}<s>${say.won(caps[i])}</s></span></li>`,
      )
      .join('');
    text(
      'versus',
      brought && level === brought.level ? (got > brought.caps ? say.more(friend) : got === brought.caps ? say.same(friend) : say.less(friend)) : '',
    );
    text('sendit', say.send);
    $<HTMLButtonElement>('send').disabled = false;
    const last = level.id === LEVELS.length;
    text('next', last ? say.plays : say.next);
    header();
    setAt('end');
    caps.forEach((c, i) =>
      setTimeout(
        () => {
          if (root.dataset.at === 'end') sound.cap(i, c);
        },
        320 + i * 190,
      ),
    );
  };
  /** The next play opens after the last one that was open, and not after one that came in a message. */
  const unlock = () => {
    if (level.id !== open0 || level.id === LEVELS.length) return;
    open0 = level.id + 1;
    zwo.storage.set('open', open0);
  };
  /** While nobody chooses, the goal is seen again from other places. */
  const replay = () => {
    mode = 'again';
    root.dataset.again = '';
    const first = m.drawn[0]?.at ?? 0,
      r = new Match(level, (e) => hear(e));
    r.script = m.drawn.slice();
    while (r.ticks < first - 45) r.step(1 / 120);
    shown = r;
    view.set(r);
    view.film.go(look === 1 ? 'above' : look === 0 ? 'side' : 'aim');
    since = 0;
    stage = 0;
  };

  $('again').onclick = () => {
    sound.wake();
    sound.tick();
    tries = 0;
    begin(level, 'cut');
  };
  $('next').onclick = () => {
    sound.wake();
    sound.tick();
    tries = 0;
    if (level.id === LEVELS.length) list(true);
    // After a friend's play from further on, back to one's own.
    else begin(LEVELS[Math.min(level.id, open0 - 1)], 'cut');
  };
  $('skip').onclick = () => {
    sound.wake();
    tries = missed = 0;
    unlock();
    begin(LEVELS[Math.min(level.id, open0 - 1)], 'cut');
  };
  $('send').onclick = async () => {
    const b = $<HTMLButtonElement>('send'),
      got = caps.filter(Boolean).length;
    b.disabled = true;
    const ok = await zwo.share({
      title: 'Trumuno',
      text: `${level.name[k]} · ${say.caps(got)}`,
      line: thread(m.shot!),
      data: pack(level, got, m.drawn),
    });
    if (ok === false) {
      b.disabled = false;
      return;
    }
    text('sendit', say.sent);
  };

  // ---- the list
  const list = (yes: boolean) => {
    root.toggleAttribute('data-list', yes);
    $('list').toggleAttribute('inert', !yes);
    if (!yes) {
      $('all').focus({ preventScroll: true });
      return;
    }
    text('plays', say.plays);
    $('close').setAttribute('aria-label', say.close);
    $('grid').innerHTML = LEVELS.map((l) => {
      const c = kept[l.id] ?? [],
        lock = l.id > open0 && !c.length;
      return `<li><button data-n="${l.id}" ${lock ? 'disabled' : ''} ${l === level ? 'aria-current="true"' : ''} aria-label="${say.play(l.id)}: ${l.name[k]}, ${say.caps(c.filter(Boolean).length)}">${cap(!lock, `<text y="8" text-anchor="middle">${l.id}</text>`)}<i>${[0, 1, 2].map((i) => `<u class="${c[i] ? 'on' : ''}"></u>`).join('')}</i><span>${l.name[k]}</span></button></li>`;
    }).join('');
    $('close').focus({ preventScroll: true });
  };
  $('all').onclick = () => {
    sound.wake();
    sound.tick();
    list(true);
  };
  $('close').onclick = () => list(false);
  $('grid').onclick = (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (!b) return;
    sound.wake();
    sound.tick();
    list(false);
    tries = missed = 0;
    begin(LEVELS[Number(b.dataset.n) - 1], 'cut');
    // Whoever chose it with the keyboard goes on with the keyboard.
    canvas.focus({ preventScroll: true });
  };

  // ---- the finger
  let id = -1,
    line: Path | null = null,
    idle = 0;
  const W = () => innerWidth,
    H = () => innerHeight;
  const down = (e: PointerEvent) => {
    sound.wake();
    if (paused) {
      go();
      return;
    }
    if ((e.target as HTMLElement).closest('button,#list')) return;
    if (root.dataset.at === 'friend' && since > 0.6) {
      begin(level, 'cut');
      return;
    }
    if (root.dataset.at === 'miss' && since > 0.35) {
      begin(level, 'cut');
    }
    if (view.film.shot === 'open') {
      if (!view.film.settled) view.film.go('aim', 0.5);
    }
    if (root.dataset.at !== 'aim' || m.phase !== 'aim' || id !== -1) return;
    id = e.pointerId;
    canvas.setPointerCapture?.(id);
    aim.begin(e.clientX, e.clientY, e.timeStamp);
    touching = true;
    line = null;
    demo(false);
    sound.breath(true);
  };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    for (const c of e.getCoalescedEvents?.() ?? [e]) aim.move(c.clientX, c.clientY, c.timeStamp || e.timeStamp);
    aim.move(e.clientX, e.clientY, e.timeStamp);
    const p = aim.path(m, W(), H());
    if (p && p.to !== line?.to && p.kind === 'pass') zwo.haptic('light');
    line = p;
    view.aim(p);
  };
  const up = (e: PointerEvent) => {
    // A browser lets a page sound from when a finger goes up, and not yet when it comes down.
    if (!paused) sound.wake();
    if (e.pointerId !== id) return;
    id = -1;
    touching = false;
    sound.breath(false);
    view.aim(null);
    if (e.type === 'pointerup' && line) shoot(line);
    line = null;
    idle = 0;
  };
  const shoot = (p: Path) => {
    if (m.phase !== 'aim') return;
    m.play(settle(p));
    setAt('fly');
  };
  addEventListener('pointerdown', down);
  addEventListener('pointermove', move);
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
  /** A stroke that nobody will end: the match stopped, or its picture is another one now. */
  const drop = () => {
    keys.clear();
    if (id === -1) return;
    id = -1;
    touching = false;
    line = null;
    sound.breath(false);
    view.aim(null);
  };
  addEventListener('blur', drop);
  addEventListener('contextmenu', (e) => e.preventDefault());

  // ---- without a finger: arrows aim, A and D bend, P passes, space shoots
  const hand = { x: 0, y: 1.2, bend: 0, on: false },
    keys = new Set<string>();
  const byHand = () => makePath(m.ball.p, new Vector3(hand.x, hand.y, 0), arc(hand.bend), 23, 'shot');
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (root.hasAttribute('data-list')) list(false);
      return;
    }
    // A button takes the keys that press it, and no others.
    const press = e.key === ' ' || e.key === 'Enter';
    if ((press && (e.target as HTMLElement).closest('button')) || root.hasAttribute('data-list')) return;
    keys.add(e.key.toLowerCase());
    if (e.repeat) return;
    if (press) {
      sound.wake();
      if (paused) go();
      else if (root.dataset.at === 'friend') begin(level, 'cut');
      else if (root.dataset.at === 'aim') {
        if (view.film.shot === 'open') view.film.go('aim', 0.4);
        view.aim(null);
        hand.on = false;
        shoot(byHand());
      } else if (root.dataset.at === 'miss') begin(level, 'cut');
    }
    if (e.key.toLowerCase() === 'p' && root.dataset.at === 'aim') {
      const o = m.passes < PASSES && m.mates().sort((a, b) => a.at.z - b.at.z)[0];
      if (o) {
        sound.wake();
        const e1 = m.soon(o, 0.7, new Vector3()).setY(R);
        shoot(makePath(m.ball.p, e1, arc(hand.bend), 14, 'pass', o.n));
      }
    }
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  const byKeys = (dt: number) => {
    const d = (a: string, b: string) => (keys.has(b) ? 1 : 0) - (keys.has(a) ? 1 : 0),
      x = d('arrowleft', 'arrowright'),
      y = d('arrowdown', 'arrowup'),
      b = d('a', 'd');
    if (!x && !y && !b) return;
    hand.on = true;
    demo(false);
    hand.x = clamp(hand.x + x * 2.6 * dt, -3, 3);
    hand.y = clamp(hand.y + y * 1.6 * dt, 0.2, 2.6);
    hand.bend = clamp(hand.bend + b * 4 * dt, -5, 5);
  };

  // ---- the first times, a line draws itself
  let ghost: Path | null = null,
    gt = 0;
  const demo = (on: boolean) => {
    if (!on) {
      if (ghost) view.aim(null);
      ghost = null;
      $('tip').classList.remove('on');
      root.removeAttribute('data-ghost');
      return;
    }
    const o = m.mates()[0];
    gt = 0;
    ghost =
      o && !m.passes
        ? makePath(m.ball.p, m.soon(o, 0.75, new Vector3()).setY(R), arc(0.7), 14, 'pass', o.n)
        : makePath(m.ball.p, new Vector3(level.tyre?.[0] ?? 1.75, level.tyre?.[1] ?? 1.5, 0), arc(level.foes ? 1.7 : 0.55), 21, 'shot');
  };
  const teach = (dt: number) => {
    const wants = !!level.hint && !kept[level.id] && root.dataset.at === 'aim' && !touching && !hand.on && view.film.settled && mode === 'play';
    if (!wants) {
      if (ghost) demo(false);
      return;
    }
    idle += dt;
    if (!ghost && idle > 0.5) {
      demo(true);
      text('tip', m.passes ? LEVELS[0].hint![k] : level.hint![k]);
      $('tip').classList.add('on');
    }
    if (!ghost) return;
    gt += dt;
    const c = gt % 3.1,
      u = smooth(0.1, 1.25, c),
      f = $('finger'),
      p = aim.screen(at(ghost, Math.max(0.001, u), new Vector3()), W(), H());
    view.aim(c < 1.9 && u > 0.08 ? ghost : null, u);
    f.style.transform = `translate(${p.x}px,${p.y}px)`;
    root.toggleAttribute('data-ghost', c < 1.75);
  };

  // ---- time
  let paused = false,
    live = 0,
    last = 0,
    covered = 0;
  const stop = () => {
    drop();
    cancelAnimationFrame(live);
    live = 0;
    sound.hush(true);
    if (paused || root.dataset.at === 'end') return;
    paused = true;
    root.dataset.paused = '';
    text('paused', say.paused);
    text('goon', say.go);
    zwo.waits(true);
  };
  const go = () => {
    paused = false;
    delete root.dataset.paused;
    zwo.waits(false);
    sound.hush(false);
    run();
  };
  const run = () => {
    if (!live) {
      last = 0;
      live = requestAnimationFrame(frame);
    }
  };
  zwo.on('pause', stop);
  zwo.on('resume', () => {
    if (!paused) go();
  });
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : !paused && go()));
  /** The one picture there is while nothing moves. A canvas that changes size, or is given back, comes back empty. */
  const redraw = () => {
    if (live) return;
    view.tick(1 / 60, 1 / 60, shown, false);
    view.draw();
  };
  addEventListener('resize', () => {
    fit();
    redraw();
  });
  const remake = () => {
    drop();
    const { film } = view;
    view.gone();
    view = new View(gl, zwo.theme);
    aim = new Aim(view.cam);
    fit();
    dress();
    view.set(shown);
    view.film.as(film);
    redraw();
  };
  zwo.on('theme', remake);
  canvas.addEventListener('webglcontextrestored', () => setTimeout(remake));

  const tick = (dt: number) => {
    since += dt;
    const t = view.film.time * dt;
    shown.step(t);
    byKeys(dt);
    teach(dt);
    if (hand.on && root.dataset.at === 'aim') view.aim(byHand());
    if (touching && line) {
      line = aim.path(m, W(), H());
      view.aim(line);
    }
    view.tick(t, dt, shown, touching || (hand.on && keys.size > 0));
    sound.wind(shown.phase === 'fly' && mode !== 'again' ? shown.ball.v.length() * view.film.time : 0);
    const a = root.dataset.at;
    if (a === 'goal' && stage === 0 && since > 1) {
      stage = 1;
      const h = view.act.hero();
      view.act.clear(shown);
      view.film.go('joy');
      if (h) view.fx.party(h.x, 0.4, h.z + 2.4);
    }
    if (a === 'goal' && stage === 1 && since > 2.35) {
      stage = 2;
      word('');
      if (mode === 'friend') {
        text('who', say.yours);
        setAt('friend');
        stage = 9;
        since = 0;
      } else {
        finish();
      }
    }
    if (a === 'friend' && stage === 9 && since > 1.1) begin(level, 'cut');
    if (a === 'end') {
      if (mode === 'play' && since > 6.2) {
        look = 0;
        replay();
      } else if (mode === 'again' && ((shown.scored && since > 1.7) || since > 14)) {
        look = (look + 1) % 3;
        replay();
      }
    }
    if (a === 'miss' && stage === 0 && since > 0.4) {
      stage = 1;
      view.film.go('sad', 0.55);
    }
    if (a === 'miss' && since > 1.75) begin(level, 'cut');
  };
  const frame = (now: number) => {
    live = requestAnimationFrame(frame);
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60,
      gap = last ? now - last : 16;
    last = now;
    // Before the drawing: a canvas that changes size is emptied.
    if (sharp.frame(gap)) fit();
    tick(dt);
    // Nothing is seen behind the list once it is up.
    covered = root.hasAttribute('data-list') ? covered + dt : 0;
    if (covered < 0.7) view.draw();
    zwo.alive();
  };

  text('againit', say.again);
  $('again').setAttribute('aria-label', say.again);
  text('skip', say.skip);
  if (brought) friendly();
  // The opening goes along the whole street, which is a lot of movement.
  else begin(level, still || zwo.calm || (DEV && q.has('cut')) ? 'cut' : 'open');
  if (DEV)
    Object.assign(window, {
      t: {
        get m() {
          return m;
        },
        get view() {
          return view;
        },
        get shown() {
          return shown;
        },
        sharp,
        tick,
        begin,
        LEVELS,
        makePath,
        arc,
        Vector3,
        shoot,
        list,
        pack: () => pack(level, caps.filter(Boolean).length, m.drawn),
        aim: () => aim,
        finish,
        Match,
        Sound,
      },
      zwo,
    });
  if (DEV && q.has('cover')) {
    begin(SCENE, 'cut');
    m.me.at.set(RUN_UP.x, 0, RUN_UP.z);
    m.me.was.copy(m.me.at);
    view.set(m);
    view.film.go('cover');
    setAt('cover');
    for (let i = 0; i < 90; i++) tick(1 / 60);
    view.draw();
  } else {
    tick(1 / 60);
    view.draw();
    if (!still) run();
  }
  zwo.painted(gl.getContext());
}
void open();
