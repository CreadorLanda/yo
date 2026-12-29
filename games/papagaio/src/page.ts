// The page around the flight: words, touches, sound and the way back to the conversation.
import { zwo } from '@zwosocial/games';
import { wear } from '../../sdk/color';
import { Sharp } from '../../sdk/sharp';
import { Beat, strength } from '../../../sdk/world/src/strength';
import { play } from './bot';
import { thread } from './cover';
import { Game } from './game';
import type { GL } from './gl';
import { pack, unpack } from './message';
import { Sound } from './sound';
import { METRE } from './wind';

/** Set by the build: true on a page of one's own, false in what is published. */
declare const DEV: boolean;
const q = new URLSearchParams(location.search);
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const SAY = {
  pt: {
    m: 'm',
    hold: 'Puxe para baixo e largue',
    steer: 'Arraste para os lados e fique no vento',
    back: 'Volte ao vento',
    reached: (n: string, m: string) => `${n} chegou a ${m} m`,
    more: 'Consegue ir mais alto?',
    over: (n: string, m: string) => `Passou ${n} por ${m} m`,
    under: (n: string, m: number, s: string) => `${m === 1 ? 'Faltou' : 'Faltaram'} ${s} m para ${n}`,
    same: (n: string) => `Igualou ${n}`,
    best: 'O seu voo mais alto',
    was: (m: string) => `O seu melhor: ${m} m`,
    send: 'Enviar',
    sent: 'Enviado',
    again: 'Outra vez',
    paused: 'Em pausa',
    go: 'Toque para continuar',
    bows: (n: number) => (n === 1 ? '1 laço' : `${n} laços`),
    card: (m: string) => `${m} m de fio`,
  },
  en: {
    m: 'm',
    hold: 'Pull down and let go',
    steer: 'Drag sideways and stay in the wind',
    back: 'Back into the wind',
    reached: (n: string, m: string) => `${n} got to ${m} m`,
    more: 'Can you go higher?',
    over: (n: string, m: string) => `You beat ${n} by ${m} m`,
    under: (n: string, _: number, s: string) => `${s} m short of ${n}`,
    same: (n: string) => `You matched ${n}`,
    best: 'Your highest flight',
    was: (m: string) => `Your best: ${m} m`,
    send: 'Send',
    sent: 'Sent',
    again: 'Again',
    paused: 'Paused',
    go: 'Tap to go on',
    bows: (n: number) => (n === 1 ? '1 bow' : `${n} bows`),
    card: (m: string) => `${m} m of line`,
  },
};

async function open() {
  await zwo.ready();
  const say = SAY[zwo.pt ? 'pt' : 'en'],
    num = (m: number) => Math.round(m).toLocaleString(zwo.pt ? 'pt-PT' : 'en-GB');
  const canvas = $<HTMLCanvasElement>('sky');
  const still = DEV && (q.has('still') || q.has('cover'));
  canvas.addEventListener('webglcontextcreationerror', (e) => console.warn(`no graphics: ${(e as WebGLContextEvent).statusMessage}`));
  const how: WebGLContextAttributes = { antialias: true, alpha: false, powerPreference: 'low-power', preserveDrawingBuffer: still };
  // The newer one draws the same, and there are web views that refuse the older one.
  const gl = (canvas.getContext('webgl2', how) as GL | null) ?? canvas.getContext('webgl', how);
  if (!gl) {
    $('say').textContent = zwo.pt ? 'Este telemóvel não consegue abrir o jogo.' : 'This phone cannot open the game.';
    zwo.painted();
    return;
  }

  const from = zwo.start?.from || (zwo.pt ? 'Alguém' : 'Someone'),
    brought = unpack(zwo.start?.data, from);
  let seed = brought?.seed ?? Number((DEV && q.get('seed')) || Math.floor(Math.random() * 2 ** 31)),
    best = zwo.storage.get('top', 0),
    first = best === 0;
  const sound = new Sound();
  sound.off = DEV && (still || q.has('mute'));
  const root = document.documentElement;
  root.lang = zwo.pt ? 'pt' : 'en';
  $('send').hidden = !zwo.can('share');

  const g = new Game(
    gl,
    canvas,
    zwo.theme,
    seed,
    {
      tell: (e) => {
        if (e.kind === 'bow') {
          sound.bow();
          zwo.haptic('light');
          bump($('bows'));
        } else if (e.kind === 'launch') {
          sound.launch();
          zwo.haptic('firm');
        } else if (e.kind === 'passed') {
          sound.passed();
          zwo.haptic('win');
        } else if (e.kind === 'over') {
          sound.fall();
          zwo.haptic('firm');
          root.dataset.at = 'fall';
        } else if (e.kind === 'drawn') {
          sound.end();
          finish();
        }
      },
    },
    () => document.createElement('canvas'),
  );
  g.calm = zwo.calm;
  g.rival = brought?.rival ?? null;

  const dress = () => {
    const l = g.look,
      s = root.style;
    wear(s, { accent: l.accent, ink: l.ink, paper: l.paper, near: l.land[2] });
    const i = zwo.insets;
    s.setProperty('--top', `${i.top}px`);
    s.setProperty('--bottom', `${i.bottom}px`);
  };
  dress();
  const asks = strength(g.gl);
  const sharp = new Sharp(Math.min(devicePixelRatio || 1, { weak: 1, middle: 1.5, strong: 2, whole: 2.5 }[asks]), 1, asks === 'weak' ? 30 : 60),
    beat = new Beat(sharp.fps);
  const fit = () => g.resize(innerWidth, innerHeight, sharp.now);
  fit();

  const bump = (el: HTMLElement) =>
    el.animate?.([{ transform: 'scale(1.35)' }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,1.6,.4,1)' });
  const text = (id: string, v: string) => {
    const el = $(id);
    if (el.textContent !== v) el.textContent = v;
  };

  const ground = () => {
    root.dataset.at = 'ground';
    text('say', say.hold);
    text('more', g.rival ? say.reached(g.rival.name, num(g.rival.m)) : best > 0 ? say.was(num(best)) : '');
  };
  let steered = 0,
    slack = 0;
  const finish = () => {
    const r = g.rival,
      m = Math.round(g.top),
      record = m > best;
    if (record) {
      best = m;
      zwo.storage.set('top', best);
    }
    // In whole metres, as they are shown: the same in the air and here.
    const by = r ? m - Math.round(r.m) : 0;
    const versus = (n: string) => (by > 0 ? say.over(n, num(by)) : by < 0 ? say.under(n, -by, num(-by)) : say.same(n));
    text('how', r ? versus(r.name) : record ? say.best : say.was(num(best)));
    text('final', num(m));
    text('got', say.bows(g.flight.bows));
    text('send', say.send);
    text('again', say.again);
    $<HTMLButtonElement>('send').disabled = false;
    first = false;
    root.dataset.at = 'end';
  };
  const again = () => {
    if (!brought) seed = Math.floor(Math.random() * 2 ** 31);
    g.reset(seed);
    ground();
  };
  $('again').onclick = () => {
    sound.wake();
    again();
  };
  $('send').onclick = async () => {
    const b = $<HTMLButtonElement>('send');
    b.disabled = true;
    const ok = await zwo.share({ title: 'Papagaio', text: say.card(num(g.top)), line: thread(g.flight.path), data: pack(g.flight, g.top, seed) });
    if (ok) text('send', say.sent);
    else b.disabled = false;
  };
  const keys = new Set<string>();
  // One finger, wherever it lands: what counts is how far it moves.
  let id = -1,
    x = 0,
    y0 = 0,
    held = 0;
  const down = (e: PointerEvent) => {
    sound.wake();
    if (paused) {
      go();
      return;
    }
    // One finger has it. Another that comes down, or a palm, changes nothing.
    if (id !== -1 || (e.target as HTMLElement).closest('button')) return;
    id = e.pointerId;
    x = e.clientX;
    y0 = e.clientY;
    held = performance.now();
  };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    if (g.phase === 'ground') g.pull = Math.min(1, Math.max(0, (e.clientY - y0) / 130)) ** 0.8;
    else if (g.phase === 'fly') {
      g.drag(e.clientX - x);
      steered += Math.abs(e.clientX - x);
    }
    x = e.clientX;
  };
  const up = (e: PointerEvent) => {
    // A browser lets a page sound from when a finger goes up, and not yet when it comes down.
    if (!paused) sound.wake();
    if (e.pointerId !== id) return;
    id = -1;
    if (g.phase !== 'ground') return;
    if (g.pull > 0.18 || (performance.now() - held < 260 && Math.abs(e.clientY - y0) < 10)) {
      if (g.pull < 0.18) g.pull = 0.6;
      launch();
    } else g.pull = 0;
  };
  /** The phone took the finger away, or nobody looks any more: the line was not let go. */
  const drop = () => {
    id = -1;
    g.pull = 0;
    keys.clear();
  };
  const launch = () => {
    g.launch();
    root.dataset.at = 'fly';
    steered = 0;
  };
  addEventListener('pointerdown', down);
  addEventListener('pointermove', move);
  addEventListener('pointerup', up);
  addEventListener('pointercancel', (e) => e.pointerId === id && drop());
  addEventListener('blur', drop);
  addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('keydown', (e) => {
    keys.add(e.key);
    if (e.repeat || (e.target as HTMLElement).closest('button')) return;
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowUp') {
      sound.wake();
      if (paused) go();
      else if (g.phase === 'ground') {
        g.pull = 0.7;
        launch();
      }
    }
  });
  addEventListener('keyup', (e) => keys.delete(e.key));

  let paused = false,
    live = 0,
    last = 0;
  const stop = () => {
    drop();
    if (paused || g.phase !== 'fly') {
      cancelAnimationFrame(live);
      live = 0;
      sound.hush(true);
      return;
    }
    paused = true;
    root.dataset.paused = '';
    text('paused', say.paused);
    text('goon', say.go);
    cancelAnimationFrame(live);
    live = 0;
    sound.hush(true);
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
    if (!paused) go();
  });
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : !paused && go()));
  /** The one picture there is while nothing moves. A canvas that changes size, or is given back, comes back empty. */
  const redraw = () => {
    if (!live) g.draw();
  };
  addEventListener('resize', () => {
    fit();
    redraw();
  });
  zwo.on('theme', () => {
    g.setTheme(zwo.theme);
    dress();
    redraw();
  });
  zwo.on('insets', dress);
  // A phone short of memory takes the graphics away. Asked not to forget, it gives them back empty.
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    // Nobody flies what cannot be seen.
    if (g.phase === 'fly') stop();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    g.remake();
    redraw();
  });

  const bot = DEV && q.has('bot');
  let shown = -1;
  const words = (dt: number) => {
    const s = g.seen,
      m = g.phase === 'ground' ? 0 : g.phase === 'drawing' || g.phase === 'fall' ? g.top : s.m;
    const whole = Math.round(m);
    if (whole !== shown) {
      shown = whole;
      text('height', num(whole));
    }
    text('bows', String(g.flight.bows));
    if (root.dataset.dark !== String(s.dark)) root.dataset.dark = String(s.dark);
    // What to do is said once, and again only to whoever is losing the wind.
    if (g.phase === 'fly') {
      if (g.flight.loose > 0.12) slack += dt;
      else slack = Math.max(0, slack - dt * 3);
      const help = first && steered < 160 && g.flight.m < 420 ? say.steer : slack > 0.18 && (first || g.flight.m < 900) ? say.back : '';
      if (help) text('tip', help);
      $('tip').classList.toggle('on', !!help);
    } else $('tip').classList.remove('on');
    const mark = $('mark');
    if (s.mark?.on && g.rival) {
      mark.style.transform = `translateY(${s.mark.y}px)`;
      text('mark', `${g.rival.name} · ${num(g.rival.m)} m`);
      mark.classList.add('on');
    } else mark.classList.remove('on');
  };
  const frame = (t: number) => {
    live = requestAnimationFrame(frame);
    beat.fps = sharp.fps;
    if (!beat.turn(t)) return;
    const dt = last ? (t - last) / 1000 : 1 / 60;
    last = t;
    // Before the drawing: a canvas that changes size is emptied.
    if (sharp.frame(dt * 1000)) fit();
    if (keys.size && g.phase === 'fly')
      g.drag(((keys.has('ArrowRight') || keys.has('d') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('a') ? 1 : 0)) * 330 * dt);
    if (bot) {
      if (g.phase === 'ground' && g.since > 1.2) launch();
      play(g, dt);
    }
    g.tick(dt);
    g.draw();
    words(dt);
    const f = g.flight;
    sound.blow(g.phase === 'fly' ? Math.min(1, f.up / 55) : g.phase === 'ground' ? 0.22 : 0.12, f.m, g.phase === 'fly' ? f.loose : 0, g.t);
  };
  ground();
  if (DEV) Object.assign(window, { g, METRE, play, pack: () => pack(g.flight, g.top, seed), words, ground, launch, finish, zwo });
  if (DEV && q.has('cover')) {
    root.dataset.at = 'cover';
    g.card();
  } else {
    g.tick(1 / 60);
    g.draw();
    words(0);
    if (!still) run();
  }
  zwo.painted(gl);
}
void open();
