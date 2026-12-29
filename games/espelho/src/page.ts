// The mirror: each person makes the character that is them in every 3D game. The person on the stage, the lists under them,
// and one button. What is chosen goes back to the app, which keeps it.
import '../../../sdk/world/src/old-phones.ts';
import { zwo } from '@zwosocial/games';
import { GENDERS, isLook, lookFor, readLook, writeLook, type PersonLook } from '../../../sdk/world/src/look.ts';
import { drawFace, Mirror } from './mirror';
import { chosen, cutOf, forPicture, keyOf, numbersOf, PARTS, said, thrown, withOne, type List, type Part } from './parts';

declare const DEV: boolean;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const SAY = {
  pt: {
    done: 'Está bom', undo: 'Voltar atrás', die: 'Outro à sorte', body: 'O seu boneco. Arraste para o rodar.', parts: 'O que mudar',
    of: (list: string, name: string, n: number, all: number) => `${list}: ${name}, ${n} de ${all}`, die_said: 'Outro boneco', ask: 'Quem é o seu boneco?', why: 'É só o ponto de partida: todas as roupas e penteados continuam disponíveis. Pode mudar a resposta em Corpo. Só os jogos do Zwo a recebem, nunca os de outros criadores.', undone: 'Como estava antes', sorry: 'Este telemóvel não consegue desenhar o seu boneco.',
  },
  en: {
    done: 'Looks good', undo: 'Undo', die: 'Surprise me', body: 'Your character. Drag to turn them around.', parts: 'What to change',
    of: (list: string, name: string, n: number, all: number) => `${list}: ${name}, ${n} of ${all}`, die_said: 'Another one', ask: 'Who is your character?', why: 'It is only where you begin: all clothes and hair stay available. You can change the answer in Body. Only the games of Zwo receive it, and never those of other creators.', undone: 'As it was', sorry: 'This phone cannot draw your character.',
  },
};
/** Ms: a picture that takes this long leaves no time for anything else. */
const LONG = 250;
/** After a picture of a choice, the stage has the card to itself for this many times as long, so that the finger is not held back. */
const BREATHES = 1.5;
const FACE = 128;
const STEPS_BACK = 40;
/** So long after the joy, the mirror closes. */
const JOY = 900;

async function open() {
  await zwo.ready();
  const lang = zwo.pt ? 'pt' : 'en';
  const say = SAY[lang];
  document.documentElement.lang = lang;
  if (zwo.calm) document.body.classList.add('calm');
  const start = zwo.start?.data as { look?: unknown; face?: unknown; fresh?: unknown } | undefined;
  const colours = () => ({ dark: zwo.theme.dark, main: zwo.theme.main, pop: zwo.theme.pop });
  if (start?.face === true) {
    // The app wants a face, and nobody is looking.
    try {
      zwo.storage.set('face', drawFace(readLook(start.look), FACE, colours()));
    } catch (e) {
      console.warn(e);
    }
    zwo.exit();
    return;
  }
  const mine = isLook(start?.look) ? start.look : (await zwo.player({ look: true })).look;
  let look = isLook(mine) ? readLook(mine) : lookFor(DEV ? (new URLSearchParams(location.search).get('id') ?? 'alone') : (await zwo.player()).id);

  const { canvas, stage, tabs, choices, done, undo, die, told } = { canvas: $<HTMLCanvasElement>('body'), stage: $('stage'), tabs: $('tabs'), choices: $('choices'), done: $<HTMLButtonElement>('done'), undo: $<HTMLButtonElement>('undo'), die: $<HTMLButtonElement>('die'), told: $('told') };
  done.textContent = say.done;
  undo.setAttribute('aria-label', say.undo);
  die.setAttribute('aria-label', say.die);
  canvas.setAttribute('aria-label', say.body);
  tabs.setAttribute('aria-label', say.parts);
  const glow = () => document.documentElement.style.setProperty('--glow', zwo.mix(zwo.theme.ground, zwo.theme.main, zwo.theme.dark ? 0.34 : 0.2));
  glow();

  let mirror: Mirror;
  try {
    mirror = new Mirror(canvas, colours(), zwo.calm, look);
  } catch (e) {
    console.warn(e);
    const p = document.createElement('p');
    p.id = 'sorry';
    p.textContent = say.sorry;
    stage.append(p);
    // There is nothing to choose for, and the way out is the app's.
    document.body.classList.add('none');
    zwo.painted();
    return;
  }

  // ---- the pictures of the choices

  type Pick = { list: List; n: number; el: HTMLButtonElement; picture: HTMLCanvasElement | null; of: string };
  let picks: Pick[] = [];
  /** The next one to draw: those on the screen first, in the order in which they are read. */
  const next = (): Pick | undefined => {
    // Behind the question nobody sees them, and what is answered changes them all.
    if (document.body.classList.contains('asks')) return undefined;
    const box = choices.getBoundingClientRect();
    let later: Pick | undefined;
    for (const p of picks) {
      if (!p.picture || p.of === keyOf(look, p.list, p.n)) continue;
      // One that is only out of date waits until they stand still again: they are what is looked at now.
      if (p.of && !mirror.still) continue;
      const r = p.el.getBoundingClientRect();
      if (r.bottom > box.top && r.top < box.bottom && r.right > 0 && r.left < innerWidth) return p;
      later ??= p;
    }
    return later;
  };
  const draw = (p: Pick) => {
    if (!p.picture) return;
    const key = keyOf(look, p.list, p.n);
    const side = Math.min(320, Math.round((p.el.clientWidth || 100) * Math.min(2, devicePixelRatio || 1)));
    if (p.picture.width !== side) p.picture.width = p.picture.height = side;
    mirror.picture(forPicture(look, p.list, p.n), cutOf(p.list, p.n), p.picture);
    p.of = key;
    p.picture.classList.add('there');
  };

  // ---- the lists

  /**
   * An app from before the question hands what is answered to every game, also
   * those of other creators, and the answer says that they never get it. Only
   * the ones that keep it say whether the character is new.
   */
  const asksWho = !start || typeof start.fresh === 'boolean';
  const parts = asksWho ? PARTS : PARTS.map((p) => ({ ...p, lists: p.lists.filter((l) => l.id !== 'gender') }));
  let part: Part = parts[0];
  const mark = () => {
    for (const p of picks) {
      const on = chosen(look, p.list) === p.n;
      p.el.setAttribute('aria-checked', String(on));
      const group = picks.filter((o) => o.list === p.list);
      p.el.tabIndex = on || (p.n === 0 && !group.some((o) => chosen(look, o.list) === o.n)) ? 0 : -1;
    }
  };
  const show = (to: Part) => {
    part = to;
    for (const b of tabs.children) {
      const on = (b as HTMLElement).dataset.id === part.id;
      b.setAttribute('aria-selected', String(on));
      (b as HTMLElement).tabIndex = on ? 0 : -1;
      if (on) (tabs as HTMLElement).scrollLeft = (b as HTMLElement).offsetLeft - (tabs.clientWidth - (b as HTMLElement).offsetWidth) / 2;
    }
    choices.textContent = '';
    choices.setAttribute('aria-label', part.name[lang]);
    picks = [];
    for (const list of part.lists) {
      const box = document.createElement('div');
      box.className = list.words ? 'words' : list.row ? 'row' : 'grid';
      box.setAttribute('role', 'radiogroup');
      box.setAttribute('aria-label', list.name[lang]);
      const numbers = numbersOf(list);
      numbers.forEach((n, i) => {
        const name = list.names[n];
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'pick';
        el.setAttribute('role', 'radio');
        el.setAttribute('aria-label', say.of(list.name[lang], name[lang], i + 1, numbers.length));
        const picture = list.words ? null : document.createElement('canvas');
        picture?.setAttribute('aria-hidden', 'true');
        el.append(picture ?? name[lang]);
        el.onclick = () => take(list, n);
        box.append(el);
        picks.push({ list, n, el, picture, of: '' });
      });
      choices.append(box);
    }
    mark();
    choices.scrollTop = 0;
    // What is said in words is the first thing of its place, and stays in sight.
    for (const list of part.lists.some((l) => l.words) ? part.lists.filter((l) => l.row) : part.lists) {
      const on = picks.find((p) => p.list === list && chosen(look, list) === p.n)?.el;
      if (!on) continue;
      if (list.row) on.parentElement!.scrollLeft = on.offsetLeft - on.parentElement!.clientWidth / 2 + on.offsetWidth / 2;
      else if (on.offsetTop + on.offsetHeight > choices.scrollTop + choices.clientHeight - 20) choices.scrollTop = on.offsetTop - choices.clientHeight / 2 + on.offsetHeight / 2;
    }
    mirror.closer(part.near);
  };
  parts.forEach((p, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.id = p.id;
    b.textContent = p.name[lang];
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-controls', 'choices');
    b.onclick = () => show(p);
    b.onkeydown = (e) => {
      const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!by) return;
      e.preventDefault();
      const to = (i + by + parts.length) % parts.length;
      show(parts[to]);
      (tabs.children[to] as HTMLElement).focus();
    };
    tabs.append(b);
  });

  // ---- choosing

  const before: PersonLook[] = [];
  /** As it came, letter by letter: nothing is said to have changed that did not. */
  const first = isLook(mine) ? mine : writeLook(look);
  const written = () => (writeLook(look) === writeLook(readLook(first)) ? first : writeLook(look));
  /** What the way back of the phone has to know. */
  const tell = () => zwo.storage.set('made', { steps: before.length, changed: written() !== first });
  let gladder = 0;
  const change = (to: PersonLook, of: Part, keeps = true) => {
    if (writeLook(to) === writeLook(look)) return false;
    if (keeps) {
      before.push(look);
      if (before.length > STEPS_BACK) before.shift();
    }
    look = to;
    undo.hidden = !before.length;
    asks();
    mirror.dress(look, { near: of.near, move: of.glad[gladder++ % of.glad.length], mood: of.mood, spins: of.spins });
    mark();
    tell();
    zwo.haptic('light');
    return true;
  };
  // ---- what is asked first, once

  const ask = $('ask');
  $('asked').textContent = say.ask;
  $('why').textContent = say.why;
  /** Whoever goes back to before they answered is asked again. */
  const asks = () => {
    const wants = asksWho && !look.gender;
    document.body.classList.toggle('asks', wants);
    ask.hidden = !wants;
  };
  numbersOf(PARTS[0].lists[0]).forEach((n) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = GENDERS[n][lang];
    b.onclick = () => {
      change(said(look, n, start?.fresh === true), PARTS[0]);
      show(parts[0]);
      tabs.querySelector<HTMLElement>('[aria-selected=true]')?.focus({ preventScroll: true });
    };
    $('answers').append(b);
  });
  const take = (list: List, n: number) => {
    change(withOne(look, list, n), part);
  };
  choices.onkeydown = (e) => {
    const at = picks.find((p) => p.el === document.activeElement);
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!at || !by) return;
    e.preventDefault();
    const numbers = numbersOf(at.list);
    const n = numbers[(numbers.indexOf(at.n) + by + numbers.length) % numbers.length];
    take(at.list, n);
    picks.find((p) => p.list === at.list && p.n === n)?.el.focus();
  };
  const WHOLE: Part = { ...PARTS[PARTS.length - 1], glad: ['cheer', 'laugh', 'clap', 'dance'] };
  let turns = 0;
  die.onclick = () => {
    // Who they are stays: a die is for clothes and hair, and not for the skin somebody has.
    if (change(thrown(look), WHOLE)) told.textContent = say.die_said;
    if (!zwo.calm) (die.firstElementChild as SVGElement).style.transform = `rotate(${++turns * 180}deg)`;
  };
  const goBack = () => {
    const was = before.pop();
    if (was && change(was, WHOLE, false)) told.textContent = say.undone;
    undo.hidden = !before.length;
  };
  undo.onclick = goBack;
  // The way back of the phone, which the app has and this page does not.
  zwo.on('back' as 'look', goBack);

  // ---- the finger on the stage

  let finger: { id: number; x: number; at: number } | null = null;
  canvas.onpointerdown = (e) => {
    finger = { id: e.pointerId, x: e.clientX, at: performance.now() };
    canvas.setPointerCapture(e.pointerId);
    mirror.hold();
  };
  canvas.onpointermove = (e) => {
    if (finger?.id !== e.pointerId) return;
    const now = performance.now();
    mirror.drag(e.clientX - finger.x, (now - finger.at) / 1000);
    [finger.x, finger.at] = [e.clientX, now];
  };
  const up = (e: PointerEvent) => {
    if (finger?.id !== e.pointerId) return;
    finger = null;
    mirror.let();
  };
  canvas.onpointerup = canvas.onpointercancel = up;
  canvas.onkeydown = (e) => {
    const by = { ArrowRight: 45, ArrowLeft: -45 }[e.key];
    if (by) mirror.turn(by);
  };

  // ---- done

  let ending = false;
  done.onclick = () => {
    if (ending) return;
    ending = true;
    // Who they are is kept also when the picture of it cannot be made.
    try {
      zwo.storage.set('face', mirror.face(look, FACE));
    } catch (e) {
      console.error(e);
    }
    zwo.storage.set('look', written());
    mirror.cheer();
    zwo.haptic('win');
    setTimeout(() => {
      zwo.exit();
      // In case nobody closes it: a page by itself, or an app that is slow.
      ending = false;
    }, zwo.calm ? 0 : JOY);
  };

  // ---- going on

  const fit = () => {
    const box = stage.getBoundingClientRect();
    mirror.size(box.width, box.height, zwo.insets.top);
  };
  addEventListener('resize', fit);
  zwo.on('insets', fit);
  zwo.on('theme', () => {
    glow();
    mirror.wear(colours());
    for (const p of picks) p.of = '';
    fit();
  });
  asks();
  fit();
  show(parts[Math.max(0, parts.findIndex((p) => p.id === (DEV && new URLSearchParams(location.search).get('part'))))]);
  if (!before.length) mirror.closer(WHOLE.near);

  let last = performance.now();
  let drawn = 0;
  let free = 0;
  /** A picture that took long is followed by as long without one, or the page would have no time to hear a finger, nor to say that it is alive. */
  let rests = 0;
  let drew = false;
  let lost = false;
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false;
    mirror.wear(colours());
    for (const p of picks) p.of = '';
  });
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    if (now < rests) return;
    const ms = now - last;
    const dt = Math.min(0.1, Math.max(0.001, ms / 1000));
    last = now;
    if (zwo.paused || lost) return;
    // The first ones make the shaders, and one with clothes in it says nothing of the rest.
    if (drawn > 3 && !drew && !rests) mirror.paced(ms);
    rests = !rests && drawn > 1 && ms > LONG ? performance.now() + Math.min(1000, ms) : 0;
    if (rests) return;
    // The stage is there first, and what goes with it right after.
    const p = drawn > 1 && now >= free ? next() : undefined;
    drew = !!p;
    if (p) {
      draw(p);
      free = performance.now() + (performance.now() - now) * BREATHES;
    }
    mirror.frame(dt);
    if (++drawn === 1) {
      zwo.painted(mirror.gl.getContext());
      mirror.hello();
    }
  };
  requestAnimationFrame(frame);
  if (DEV) Object.assign(globalThis, { mirror, look: () => writeLook(look), left: () => picks.filter((p) => p.picture && p.of !== keyOf(look, p.list, p.n)).length });
}
void open();
