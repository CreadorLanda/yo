// The page around the match: words, the finger, the bottle caps, what is kept, and
// the way back to the conversation.
import { zwo, type Player, type Room } from '@zwosocial/games';
import { Vector3, WebGLRenderer } from 'three';
import { mix, wear } from '../../sdk/color';
import { Sharp } from '../../sdk/sharp';
import { ASKED, Beat, strength } from '../../../sdk/world/src/strength';
import { Aim } from './aim';
import { RUN_UP, SCENE, thread } from './cover';
import {
  capsOf,
  over,
  played,
  playOf,
  PLAYS,
  read as readDuel,
  seated,
  sideAt,
  start as newDuel,
  triesOf,
  tryNo,
  turnOf,
  winner,
  type Duel,
  AIMS,
  clockOf,
  HELD,
} from './duel';
import { weave } from './letters';
import { LEVELS } from './levels';
import { Match, STEP, type Aim as Goalkind, type Level, type Said } from './match';
import { cues, live as liveLine, pack, PASSES, readLines, readLive, settle, unpack } from './message';
import { arc, at, makePath, R, type Path } from './path';
import { bring, type People } from './people';
import { clamp, smooth } from './shape';
import { Sound } from './sound';
import { bringStreet, type Street } from './street';
import { View } from './view';
import { heroOf, readBody, type Body, type Hero } from './who';
import { readLook } from '../../../sdk/world/src/look.ts';

/** Set by the build: true on a page of one's own, false in what is published. */
declare const DEV: boolean;
const q = new URLSearchParams(location.search);
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const SAY = {
  pt: {
    why: {
      saved: 'Defesa',
      blocked: 'Bloqueado',
      wide: 'Ao lado',
      over: 'Por cima',
      post: 'No poste',
      lost: 'Fora',
      short: 'Faltou força',
      goat: 'No cabrito',
      stolen: 'Roubaram a bola',
      spring: 'Voou do poste!',
      wheel: 'Com o pé!',
      late: 'Passou o tempo',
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
    go: 'Toque para continuar',
    from: (n: string) => `${n} marcou assim`,
    yours: 'A sua vez',
    more: (n: string) => `Superou ${n}`,
    same: (n: string) => `Igualou ${n}`,
    less: (n: string) => `${n} fez melhor`,
    caps: (n: number) => (n === 1 ? '1 rolha' : `${n} rolhas`),
    has: (yes: boolean) => (yes ? ', ganha' : ', por ganhar'),
    skip: 'Passar à frente',
    duel: 'Duelo',
    wait: 'À espera de alguém',
    mine: 'A sua vez',
    turn: (n: string) => `Remata ${n}`,
    waits: (n: string) => `À espera de ${n}`,
    won: 'Vitória',
    wonBy: (n: string) => `Ganhou ${n}`,
    draw: 'Empate',
    rematch: 'Desforra',
    alone: 'Jogar sozinho',
    left: (n: string) => `${n} saiu`,
    kept: 'Se voltar, continuam de onde estavam.',
    place: (n: number) => `${n}.º no quadro da conversa`,
    side: (n: string, c: number) => `${n}, ${c === 1 ? '1 rolha' : `${c} rolhas`}`,
    none: 'Este telemóvel não consegue abrir o jogo.',
    failed: 'Não foi possível carregar o jogo. Verifique a ligação e abra-o de novo.',
    list: (n: number, m: number) => `Jogadas, ${n} de ${m} rolhas`,
    play: (n: number) => `Jogada ${n}`,
    you: 'O seu boneco',
    youNote: 'Escolha com que corpo joga. Pode mudar depois, na lista de jogadas.',
    man: 'Homem',
    woman: 'Mulher',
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
      stolen: 'They took it',
      spring: 'Off the post!',
      wheel: 'With a foot!',
      late: 'Time is up',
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
    has: (yes: boolean) => (yes ? ', won' : ', not yet'),
    skip: 'Skip this one',
    duel: 'Duel',
    wait: 'Waiting for somebody',
    mine: 'Your shot',
    turn: (n: string) => `${n} shoots`,
    waits: (n: string) => `Waiting for ${n}`,
    won: 'You won',
    wonBy: (n: string) => `${n} won`,
    draw: 'A draw',
    rematch: 'Rematch',
    alone: 'Play alone',
    left: (n: string) => `${n} left`,
    kept: 'If they come back, you go on from where you were.',
    place: (n: number) => `Number ${n} on the board of the chat`,
    side: (n: string, c: number) => `${n}, ${c === 1 ? '1 cap' : `${c} caps`}`,
    none: 'This phone cannot open the game.',
    failed: 'The game could not be loaded. Check the connection and open it again.',
    list: (n: number, m: number) => `Plays, ${n} of ${m} caps`,
    play: (n: number) => `Play ${n}`,
    you: 'Your character',
    youNote: 'Choose the body you play with. You can change it later, in the list of plays.',
    man: 'Man',
    woman: 'Woman',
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
  $('send').hidden = !zwo.can('share');
  // Who plays, and what their character looks like. It is asked while the rest loads.
  let myId = '',
    myLook: string | undefined,
    here = readBody(zwo.storage.get<unknown>('body', null));
  const known = still
    ? Promise.resolve()
    : zwo
        .player({ look: true })
        .then((p) => void ([myId, myLook] = [p.id, p.look]))
        .catch(() => {});
  /** What they said in Zwo: 0 when nobody asked them yet, or in an app that does not say. */
  const inZwo = () => (myLook ? (readLook(myLook).gender ?? 0) : 0);
  let gl: WebGLRenderer;
  try {
    gl = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: still });
  } catch {
    $('word').textContent = say.none;
    root.dataset.at = 'none';
    zwo.painted();
    return;
  }
  // Said at once: a game that says nothing in its first second is taken for one that is ready.
  zwo.progress(0);
  let people: People, street: Street;
  try {
    // Both at once, and one count for the two.
    const got = [0, 0],
      tell = (i: number) => (part: number) => ((got[i] = part), zwo.progress(got[0] * 0.55 + got[1] * 0.45));
    [people, street] = await Promise.all([bring(tell(0)), bringStreet(tell(1))]);
  } catch (e) {
    console.error(e);
    $('word').textContent = say.failed;
    root.dataset.at = 'none';
    zwo.painted();
    return;
  }
  await Promise.race([known, new Promise((r) => setTimeout(r, 1500))]);
  const sound = new Sound();
  sound.off = still || (DEV && q.has('mute'));

  // ---- what is kept
  const kept = zwo.storage.get<Record<string, number[]>>('caps', {});
  let open0 = zwo.storage.get('open', 1);
  // Whoever had won all the plays there were goes on with the first of those that came after.
  while (open0 < LEVELS.length && kept[open0]) open0++;
  const total = () => Object.values(kept).reduce((a, c) => a + c.filter(Boolean).length, 0);
  const brought = unpack(zwo.start?.data),
    friend = zwo.start?.from || (zwo.pt ? 'Alguém' : 'Someone');

  // ---- who shoots
  /** An app that does not say how somebody looks leaves them as one of ours, except to a friend, who has to see the same one. */
  const me = (): Hero => (myId && (myLook || room) ? heroOf(room?.me.id ?? myId, myLook, here) : null);
  const theirs = (p: Player | undefined): Hero => (!p ? null : p.isMe ? me() : heroOf(p.id, p.look, readBody(p.get('body'))));
  /** Nobody can tell which body is theirs, so they say it here, once. Whoever said that they would rather not is not asked again. */
  const asksBody = () => !!myLook && !inZwo() && !here;

  // ---- the picture
  const asks = ASKED[strength(gl.getContext())];
  let view = new View(gl, zwo.theme, people, street, asks.detail),
    aim = new Aim(view.cam),
    sharp = new Sharp(Math.min(devicePixelRatio || 1, asks.sharp), 0.8, asks.fps),
    beat = new Beat(asks.fps);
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
  /** The plays where the keeper has already gone over on the hands. */
  const tricked = new Set<number>();
  /** `mine` and `theirs`: a try of a duel, on the phone of whoever draws it and on all the others. */
  let mode: 'play' | 'friend' | 'again' | 'mine' | 'theirs' = brought ? 'friend' : 'play',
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

  /** On the pitch as they are now: the one who shoots changed, or is known at last. */
  const redress = () => {
    view.as(shooter(), shown.level.id);
    redraw();
  };
  const shooter = (): Hero => {
    if (mode === 'friend') return brought?.as ? heroOf(friend, brought.as.look, brought.as.body) : me();
    if (!duel) return me();
    const side = over(duel) ? winner(duel) : null,
      id = over(duel) ? (side === null ? room!.me.id : duel.ids[side]) : (turnOf(duel) ?? duel.ids[0]);
    // A replay, and the end of a try, are of whoever shot it.
    return theirs(someone(showing >= 0 && !over(duel) ? shot : id)) ?? me();
  };
  /** Whose try is on. */
  let shot: string | null = null;
  const place = (it: Match) => {
    view.as(shooter(), it.level.id);
    view.set(it);
  };
  const begin = (l: Level, how: 'open' | 'cut' | 'fly') => {
    delete root.dataset.again;
    level = l;
    mode = 'play';
    m = shown = new Match(l, (e) => hear(e));
    // In a duel both have to have the same chance.
    m.trick = !duel && l.id > 2 && !tricked.has(l.id);
    place(m);
    if (asksBody() && !(duel && shot !== room?.me.id)) body(true);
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
    place(m);
    view.film.go('aim');
    since = 0;
    stage = 0;
    header();
    setAt('friend');
    text('who', say.from(friend));
  };

  /** Going fast over what was missed, with nothing to be heard of it. */
  let quiet = false;
  const hear = (e: Said) => {
    if (mode !== 'again' && !quiet) {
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
      else if (e.kind === 'hands') sound.fall();
      else if (e.kind === 'spring') {
        sound.post();
        zwo.haptic('firm');
      } else if (e.kind === 'goat') {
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
      if (mode === 'play' || mode === 'mine') setAt('aim');
      idle = 0;
    } else if (e.kind === 'goal') {
      view.film.go('net');
      since = 0;
      stage = 0;
      if (mode !== 'again') {
        if (!quiet) {
          sound.net();
          sound.goal();
          if (mode !== 'theirs') zwo.haptic('win');
        }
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
      if (!quiet) sound.oh();
      // Nobody could have scored that one: it is met once, and does not count as a try.
      if (e.why === 'wheel') tricked.add(level.id);
      else if (!duel) {
        tries++;
        missed++;
      }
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
          `<li${caps[i] ? '' : ' class="no"'} style="--i:${i}">${cap(caps[i])}<span>${say.aim[a as Goalkind]}<s>${say.has(caps[i])}</s></span></li>`,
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
    place(r);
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
  const mine = () => {
    const it = me();
    return it && myLook ? { look: myLook, body: it.body } : undefined;
  };
  $('send').onclick = async () => {
    const b = $<HTMLButtonElement>('send'),
      got = caps.filter(Boolean).length;
    b.disabled = true;
    const ok = await zwo.share({
      title: 'Trumuno',
      text: `${level.name[k]} · ${say.caps(got)}`,
      line: thread(m.shot!),
      data: pack(level, got, m.drawn, mine()),
    });
    if (ok) text('sendit', say.sent);
    else b.disabled = false;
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
    // What they said in Zwo is changed there.
    $('you').hidden = !myLook || inZwo() === 1 || inZwo() === 2;
    text('youis', me()?.body === 2 ? say.woman : say.man);
    $('close').focus({ preventScroll: true });
  };
  // ---- which body is theirs, for whoever did not say it in Zwo
  const body = (yes: boolean) => {
    root.toggleAttribute('data-me', yes);
    $('me').toggleAttribute('inert', !yes);
    if (!yes) return;
    drop();
    const is = here ?? 0;
    $('man').setAttribute('aria-pressed', String(is === 1));
    $('woman').setAttribute('aria-pressed', String(is === 2));
  };
  const chose = (it: Body) => () => {
    sound.wake();
    sound.tick();
    zwo.haptic('light');
    here = it;
    zwo.storage.set('body', it);
    room?.me.set('body', it);
    redress();
    body(false);
    if (root.hasAttribute('data-list')) list(true);
    else canvas.focus({ preventScroll: true });
  };
  text('metitle', say.you);
  text('menote', say.youNote);
  text('man', say.man);
  text('woman', say.woman);
  text('youtitle', say.you);
  $('man').onclick = chose(1);
  $('woman').onclick = chose(2);
  $('you').onclick = () => {
    sound.wake();
    sound.tick();
    body(true);
    $(here === 2 || me()?.body === 2 ? 'woman' : 'man').focus({ preventScroll: true });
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
    if ((e.target as HTMLElement).closest('button,#list,#me')) return;
    if (root.dataset.at === 'friend' && since > 0.6) {
      begin(level, 'cut');
      return;
    }
    if (root.dataset.at === 'miss' && since > 0.35 && !duel) {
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
    if (mode === 'mine') tellLines();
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
      if (root.hasAttribute('data-me')) {
        // The first time there is no other way out than to choose.
        if (!asksBody()) body(false);
      } else if (root.hasAttribute('data-list')) list(false);
      return;
    }
    // A button takes the keys that press it, and no others.
    const press = e.key === ' ' || e.key === 'Enter';
    if ((press && (e.target as HTMLElement).closest('button')) || root.hasAttribute('data-list') || root.hasAttribute('data-me')) return;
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
      } else if (root.dataset.at === 'miss' && !duel) begin(level, 'cut');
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
        : makePath(m.ball.p, new Vector3(m.tyre?.x ?? 1.75, level.tyre?.[1] ?? 1.5, 0), arc(level.foes ? 1.7 : 0.55), 21, 'shot');
  };
  const teach = (dt: number) => {
    const wants = !!level.hint && !kept[level.id] && root.dataset.at === 'aim' && !touching && !hand.on && view.film.settled && mode === 'play' && !root.hasAttribute('data-me');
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

  // ---- two people
  let room: Room | null = null,
    duel: Duel | null = null,
    /** The try that is seen now. The room may be at the next one already. */
    showing = -1,
    rested = true,
    behind = 0,
    both = 0,
    /** How long this try was aimed at here, and how long ago it began, in seconds. */
    aimed = 0,
    began = 0,
    counted = 0,
    told = -1,
    hidesTurn = 0;
  /** Of a try, with what comes before it: a phone that is still at the last one is not taken for this one. */
  const FAR = 1e5;
  const someone = (id: string | null): Player | undefined => [...(room?.players ?? []), ...(room?.watchers ?? [])].find((p) => p.id === id);
  const names = new Map<string, string>();
  const nameOf = (id: string) => someone(id)?.name ?? names.get(id) ?? friend;
  const pill = (v: string, forMs = 0) => {
    clearTimeout(hidesTurn);
    if (v) text('turn', v);
    $('turn').classList.toggle('on', !!v);
    if (forMs) hidesTurn = window.setTimeout(() => $('turn').classList.remove('on'), forMs);
  };
  /** Who has what, and whose turn it is. */
  const board = () => {
    root.toggleAttribute('data-room', !!room);
    root.toggleAttribute('data-duel', !!duel);
    if (!duel) return;
    const now = duel;
    document.querySelectorAll<HTMLElement>('.side').forEach((el, side) => {
      const id = now.ids[side],
        p = someone(id),
        name = nameOf(id),
        got = triesOf(now, side as 0 | 1);
      if (p) names.set(id, p.name);
      el.className = `side${turnOf(now) === id ? ' on' : ''}${!p || p.away ? ' off' : ''}`;
      el.setAttribute('role', 'img');
      el.setAttribute('aria-label', say.side(name, capsOf(now, side as 0 | 1)));
      const face = document.createElement('span'),
        words = document.createElement('p'),
        who = document.createElement('b'),
        pips = document.createElement('i'),
        all = document.createElement('strong');
      face.className = 'face';
      el.style.setProperty('--seat', p && !p.watching ? p.color : side ? '#FE9E0E' : '#7856E5');
      if (p?.avatarUrl) face.style.backgroundImage = `url("${p.avatarUrl}")`;
      else face.textContent = [...name][0]?.toUpperCase() ?? '';
      who.textContent = name;
      for (let i = 0; i < PLAYS; i++) {
        const u = document.createElement('u');
        if (i < got.length)
          u.className = `${got[i] ? 'goal' : 'miss'}${i === got.length - 1 && sideAt(now, now.got.length - 1) === side ? ' new' : ''}`;
        pips.append(u);
      }
      all.textContent = String(capsOf(now, side as 0 | 1));
      words.append(who, pips);
      el.replaceChildren(face, words, all);
    });
  };
  const card = (title: string, line: string) => {
    text('won', title);
    text('place', line);
    text('alone', say.alone);
    root.dataset.over = '';
    $('over').removeAttribute('inert');
    pill('');
  };
  const uncard = () => {
    delete root.dataset.over;
    $('over').setAttribute('inert', '');
  };

  const clock = (left: number | null) => {
    const el = $('clock'),
      now = left === null ? '' : String(left);
    if (now && el.textContent !== now) {
      el.textContent = now;
      if (mode === 'mine' && left! <= 3) zwo.haptic('light');
    }
    el.classList.toggle('on', left !== null);
    el.classList.toggle('last', left !== null && left <= 3);
  };
  /** Nobody shot in time. */
  const late = () => {
    drop();
    clock(null);
    since = 0;
    stage = 1;
    sound.oh();
    setAt('miss');
    word(say.why.late);
  };
  /** Whoever shoots counts, and tells the others when it is to be seen. */
  const count = () => {
    // Of the clock on the wall: on a slow phone the match goes slower than it. A pause is no aiming.
    const now = performance.now(),
      dt = Math.min(1000, now - counted) / 1000;
    counted = now;
    if (!duel || rested || tryNo(duel) !== showing) {
      clock(null);
      return;
    }
    const at = root.dataset.at,
      p = someone(turnOf(duel));
    if (mode === 'mine') {
      if (at === 'aim' && m.phase === 'aim' && !root.hasAttribute('data-me')) aimed += dt;
      const left = at === 'aim' ? clockOf(aimed) : null;
      clock(left);
      room!.me.set('left', left);
      if (at === 'aim' && aimed >= AIMS) late();
      return;
    }
    const left = p?.get<number | null>('left', null);
    clock(at === 'watch' && typeof left === 'number' && left >= 0 && left <= AIMS ? Math.round(left) : null);
    // Whoever fell is waited for, and their seat is not kept for ever.
    if (!p || p.away) return;
    began += dt;
    if (began > HELD && !room!.me.watching) room!.set('duel', played(duel, 0));
  };
  const tellLines = () => room?.me.set('try', { n: showing, lines: pack(level, 0, m.drawn).lines });
  /**
   * Whoever opened the page anew, back from the chat, goes on with their own try
   * from where it was: the lines they had drawn, and the time they had left.
   */
  const goOn = () => {
    const was = room!.me.get<{ n: number; lines: unknown }>('try'),
      lines = was?.n === showing ? readLines(was.lines) : null,
      at = room!.me.get<number>('tick', -1),
      to = Math.floor(at / FAR) === showing ? Math.floor(at - showing * FAR) : (lines?.at(-1)?.t ?? 0),
      left = room!.me.get<number | null>('left', null);
    if (!lines) return;
    if (typeof left === 'number' && left >= 0 && left <= AIMS) aimed = AIMS - left;
    if (!lines.length) return;
    m.script = cues(lines);
    quiet = true;
    while (m.ticks < to && m.ticks < 72000) m.step(STEP);
    quiet = false;
    if (root.dataset.at === 'aim' && m.phase !== 'aim') setAt('fly');
  };
  /** The next try, on every phone. */
  const turn = () => {
    const id = turnOf(duel!)!,
      mine = id === room!.me.id && !room!.me.watching;
    showing = tryNo(duel!);
    aimed = began = 0;
    clock(null);
    rested = false;
    behind = 0;
    tries = 0;
    uncard();
    drop();
    shot = id;
    begin(
      LEVELS.find((l) => l.id === playOf(duel!))!,
      'cut',
    );
    mode = mine ? 'mine' : 'theirs';
    // Whoever only watches has nobody to dress.
    if (room!.me.watching) body(false);
    if (mine) {
      goOn();
      tellLines();
    }
    else setAt('watch');
    pill(mine ? say.mine : say.turn(nameOf(id)), 1900);
    if (mine) zwo.haptic('light');
  };
  /** The play is over here, and was seen to its end. */
  const rest = () => {
    rested = true;
    word('');
    const got = root.dataset.at === 'goal' ? caps.filter(Boolean).length : 0;
    clock(null);
    setAt('rest');
    // Whoever drew it says what it was. The last decimal may be another one on another phone.
    if (mode === 'mine' && duel && tryNo(duel) === showing) room!.set('duel', played(duel, got));
  };
  const ended = () => {
    showing = -2;
    const side = winner(duel!),
      mine = duel!.ids.indexOf(room!.me.id),
      won = side !== null && side === mine;
    setAt('rest');
    // It closes on somebody happy, whatever the last ball did.
    mode = 'mine';
    m = shown = new Match(level);
    m.cheer();
    place(m);
    stage = 0;
    card(side === null ? say.draw : won ? say.won : say.wonBy(nameOf(duel!.ids[side])), '');
    text('rematch', say.rematch);
    $('rematch').hidden = mine < 0;
    $<HTMLButtonElement>('rematch').disabled = false;
    if (won) {
      sound.goal();
      zwo.haptic('win');
    }
    if (mine < 0 || told === duel!.k) return;
    told = duel!.k;
    const { k } = duel!,
      score = capsOf(duel!, mine as 0 | 1);
    if (!score || !zwo.can('leaderboard')) return;
    void zwo.leaderboard.submit({ board: 'duel', score }).then((it) => {
      if (it?.rank && showing === -2 && duel?.k === k) text('place', say.place(it.rank));
    });
  };
  /** One phone begins each duel, and puts whoever sits down in the place of whoever left. */
  const lead = (dt: number) => {
    const ids = room!.players.filter((p) => !p.away).map((p) => p.id);
    if (!duel || (over(duel) && room!.players.length === 2 && room!.players.every((p) => p.get('again') === duel!.k))) {
      // A moment for whoever came to see where they are.
      both = ids.length > 1 ? both + dt : 0;
      if (both < 1.4) return;
      both = 0;
      const k = duel ? duel.k + 1 : 0;
      let i = 0;
      // Sides stay as they were: the same person is on the same side of the screen.
      room!.set(
        'duel',
        newDuel(duel && duel.ids.every((id) => ids.includes(id)) ? duel.ids : [ids[0], ids[1]], k, () => room!.random(`plays ${k} ${i++}`)),
      );
      return;
    }
    const next = seated(
      duel,
      room!.players.map((p) => p.id),
    );
    if (next) room!.set('duel', next);
  };
  /** The match of another phone, a moment later: the same steps, and the same lines at the same step. */
  const follow = (t: number) => {
    const p = someone(turnOf(duel!)) ?? someone(duel!.ids[showing % 2]),
      its = p?.get<{ n: number; lines: unknown }>('try'),
      lines = its?.n === showing ? readLines(its.lines) : null,
      at = p ? room!.smooth(p, 'tick', -1) : -1,
      of = Math.floor(at / FAR),
      to = of === showing ? Math.floor(at - of * FAR) : m.ticks;
    if (!duel || tryNo(duel) !== showing) {
      // It is over there, and goes to its end here by itself.
      shown.step(t);
      return;
    }
    const n = m.drawn.length;
    // It began again there, or a line came after its step had gone by.
    if (lines && (lines.length < n || (lines[n] && lines[n].t < m.ticks) || to < m.ticks - 240)) {
      m = shown = new Match(level, hear);
      place(m);
      setAt('watch');
    }
    if (lines) m.script = cues(lines);
    quiet = to - m.ticks > 90;
    while (m.ticks < to && m.ticks < 72000) m.step(STEP);
    quiet = false;
    if (m.phase === 'aim' && root.dataset.at === 'watch') view.aim(p ? readLive(room!.smooth(p, 'line', []), m.ball.p) : null);
    else if (n < m.drawn.length) view.aim(null);
  };
  const two = (dt: number) => {
    if (!room) return;
    if (room.isHost) lead(dt);
    if (!duel) return;
    const next = over(duel) ? -2 : tryNo(duel);
    if (next === showing) {
      const h = next === -2 && stage === 0 && view.act.hero();
      if (h) {
        stage = 1;
        view.film.go('joy');
        if (winner(duel) !== null) view.fx.party(h.x, 0.4, h.z + 2.4);
      }
      return;
    }
    behind += dt;
    // It was over there with no ball in the air: the time was up.
    if (root.dataset.at === 'watch' && m.phase === 'aim' && duel.got[duel.got.length - 1] === 0) {
      late();
      return;
    }
    // What is on is seen to its end, unless there is nothing on.
    if (rested || showing < 0 || behind > (root.dataset.at === 'watch' ? 0.7 : 5)) {
      if (next === -2) ended();
      else turn();
    }
  };
  /** Somebody came, left, fell or came back. */
  const around = () => {
    board();
    if (!duel) {
      pill(room && room.players.length < 2 ? say.wait : '');
      return;
    }
    if (over(duel)) return;
    const gone = duel.ids.find((id) => !room!.players.some((p) => p.id === id)),
      fell = room!.players.find((p) => p.away && duel!.ids.includes(p.id));
    if (gone) {
      card(say.left(nameOf(gone)), room!.me.watching ? '' : say.kept);
      $('rematch').hidden = true;
      return;
    }
    if (showing >= 0) uncard();
    if (fell) pill(say.waits(fell.name));
    else if ($('turn').textContent?.startsWith(say.waits(''))) pill('');
  };
  const looks = () => {
    const was = duel;
    duel = readDuel(room!.get('duel'));
    if (duel && was && JSON.stringify(was) === JSON.stringify(duel)) return;
    // Another one in the place of whoever left takes the same try from its beginning.
    if (duel && was && duel.ids.join() !== was.ids.join()) showing = -1;
    if (duel && !was) pill('');
    around();
  };
  const alone = () => {
    room = duel = null;
    showing = -1;
    shot = null;
    uncard();
    pill('');
    clock(null);
    board();
    if (mode === 'mine' || mode === 'theirs') begin(LEVELS[open0 - 1], 'cut');
  };
  const together = async () => {
    const it = await zwo.rooms.join();
    if (!it || it === room) return;
    room = it;
    showing = -1;
    if (here) it.me.set('body', here);
    it.on('person', (p) => p.id === shot && redress());
    list(false);
    for (const e of ['join', 'leave', 'away', 'seat', 'host', 'back'] as const) it.on(e, around);
    it.on('state', looks);
    it.on('player', (p, key) => {
      if (key === 'body' && p.id === shot) redress();
      if (key !== 'again' || !duel || !over(duel) || p.isMe || p.get('again') !== duel.k) return;
      text('place', `${p.name}: ${say.rematch}`);
    });
    it.on('end', alone);
    looks();
    around();
    // The app stops a game while it asks with whom.
    if (paused) go();
  };
  $('with').onclick = () => {
    sound.wake();
    sound.tick();
    void together();
  };
  $('alone').onclick = () => {
    sound.wake();
    sound.tick();
    room?.leave();
    alone();
  };
  $('rematch').onclick = () => {
    sound.wake();
    sound.tick();
    if (!room || !duel) return;
    room.me.set('again', duel.k);
    $<HTMLButtonElement>('rematch').disabled = true;
    text('rematch', say.waits(nameOf(duel.ids[duel.ids.indexOf(room.me.id) ? 0 : 1])));
  };
  text('withit', say.duel);
  $('with').hidden = !zwo.can('rooms');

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
  };
  const go = () => {
    paused = false;
    delete root.dataset.paused;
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
    // With somebody waiting there is no touch to wait for.
    if (!paused || room) go();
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
    view = new View(gl, zwo.theme, people, street, asks.detail);
    aim = new Aim(view.cam);
    fit();
    dress();
    place(shown);
    view.film.as(film);
    redraw();
  };
  zwo.on('theme', remake);
  zwo.on('insets', dress);
  // Painted while another app is in front, it would come out black: it waits to be seen.
  canvas.addEventListener('webglcontextrestored', () => requestAnimationFrame(remake));

  const tick = (dt: number) => {
    since += dt;
    const t = view.film.time * dt;
    two(dt);
    if (room) count();
    if (mode === 'theirs') follow(t);
    else shown.step(t);
    if (mode === 'mine' && !rested) {
      room!.me.set('tick', showing * FAR + m.ticks);
      room!.me.set('line', touching && line ? liveLine(line) : null);
    }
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
      } else if (duel) rest();
      else finish();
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
    // Whoever saved it with a foot is still on the way down, and pleased. That is worth seeing.
    const stays = shown.wheel ? 1.35 : 0;
    if (a === 'miss' && stage === 0 && since > 0.4 + stays) {
      stage = 1;
      view.film.go('sad', 0.55);
    }
    if (a === 'miss' && since > 1.75 + stays) {
      if (duel && showing >= 0) rest();
      else begin(level, 'cut');
    }
  };
  const frame = (now: number) => {
    live = requestAnimationFrame(frame);
    beat.fps = sharp.fps;
    if (!beat.turn(now)) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60,
      gap = last ? now - last : 16;
    last = now;
    // Before the drawing: a canvas that changes size is emptied.
    if (sharp.frame(gap)) fit();
    tick(dt);
    // Nothing is seen behind the list once it is up.
    covered = root.hasAttribute('data-list') ? covered + dt : 0;
    if (covered < 0.7) view.draw();
  };

  text('againit', say.again);
  $('again').setAttribute('aria-label', say.again);
  text('skip', say.skip);
  /** Their character came late, or they made another one while the game was open. */
  const again = () => {
    if (!asksBody() && root.hasAttribute('data-me') && !root.hasAttribute('data-list')) body(false);
    if (mode !== 'theirs' && mode !== 'friend') redress();
  };
  if (!myId) void known.then(() => myId && again());
  zwo.on('look', () => {
    void zwo.player({ look: true }).then((p) => {
      [myId, myLook] = [p.id, p.look];
      again();
    });
  });
  if (zwo.start?.room) void together();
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
