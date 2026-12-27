// The race on the page: the touches, the words, the clock, and what is kept.
import { zwo } from '@zwosocial/games';
import { CanvasTexture, DirectionalLight, EquirectangularReflectionMapping, FogExp2, HalfFloatType, Mesh, OrthographicCamera, PlaneGeometry, PMREMGenerator, PCFShadowMap, Scene, ShaderMaterial, Vector3, WebGLRenderer, WebGLRenderTarget, type Texture } from 'three';
import { Sharp } from '../../sdk/sharp';
import { setAir, SUN } from './air';
import { Body } from './car';
import { GRID, Race, STEP, type Gear, type Heard, type Steer } from './drive';
import { Dust, Marks } from './dust';
import { bring, WHO, type Files } from './files';
import { LIGHT, makeGate, makeLand, makeRail, makeRoad, makeSky, Standing } from './mountain';
import { Eye, Film } from './sight';
import { Sound } from './sound';
import { clamp, Way } from './way';

/** Set by the build: true on a page of one's own, false in what is published. */
declare const DEV: boolean;
const q = new URLSearchParams(location.search);
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const SAY = {
  pt: {
    about: 'Cinco carros, a Serra da Leba e o sol a pôr-se. Chegue ao fundo em primeiro.',
    go: 'Correr',
    brake: 'Travar',
    toD: 'Ponha a caixa em D',
    toR: 'Preso! Ponha em R e recue',
    slow: 'Trave antes dos ganchos',
    lie: 'Vire o telemóvel de lado',
    wheel: 'Conduzir com volante',
    arrows: 'Conduzir com setas',
    names: { wheel: 'Volante', left: 'Virar à esquerda', right: 'Virar à direita', gas: 'Acelerador', gate: 'Caixa de velocidades' },
    start: 'Já!',
    again: 'Correr outra vez',
    send: 'Enviar',
    sent: 'Enviado',
    place: (n: number) => `${n}.º lugar`,
    first: 'Vitória!',
    best: (t: string) => `${t}, o seu melhor tempo`,
    time: (t: string, b: string) => `${t}. O seu melhor é ${b}`,
    card: (t: string, n: number) => `Desci a Leba em ${t} e fiquei em ${n}.º. Consegue melhor?`,
    paused: 'Em pausa',
    on: 'Toque para continuar',
    none: 'Este telemóvel não consegue abrir o jogo.',
    failed: 'Não foi possível carregar o jogo. Verifique a ligação e abra-o de novo.',
  },
  en: {
    about: 'Five cars, the Leba pass and the sun going down. Be the first at the bottom.',
    go: 'Race',
    brake: 'Brake',
    toD: 'Put it in D',
    toR: 'Stuck! Put it in R and go back',
    slow: 'Brake before the hairpins',
    lie: 'Turn the phone on its side',
    wheel: 'Drive with the wheel',
    arrows: 'Drive with arrows',
    names: { wheel: 'Steering wheel', left: 'Turn left', right: 'Turn right', gas: 'Accelerator', gate: 'Gear lever' },
    start: 'Go!',
    again: 'Race again',
    send: 'Send',
    sent: 'Sent',
    place: (n: number) => ['1st', '2nd', '3rd', '4th', '5th'][n - 1] + ' place',
    first: 'You won!',
    best: (t: string) => `${t}, your best time`,
    time: (t: string, b: string) => `${t}. Your best is ${b}`,
    card: (t: string, n: number) => `I came down Leba in ${t} and finished ${['1st', '2nd', '3rd', '4th', '5th'][n - 1]}. Can you do better?`,
    paused: 'Paused',
    on: 'Touch to go on',
    none: 'This phone cannot open the game.',
    failed: 'The game could not be loaded. Check the connection and open it again.',
  },
};
const clock = (ms: number) => `${Math.floor(ms / 60000)}:${((ms % 60000) / 1000).toFixed(2).padStart(5, '0')}`;

/** The light that comes from everywhere, out of the photograph of the sky. */
function around(gl: WebGLRenderer, air: Texture): Texture {
  const t = new WebGLRenderTarget(512, 256, { type: HalfFloatType, depthBuffer: false }),
    s = new Scene(),
    sheet = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        depthTest: false,
        uniforms: { map: { value: air } },
        vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: `uniform sampler2D map; varying vec2 u; ${LIGHT} void main() { gl_FragColor = vec4(light(texture2D(map, u)), 1.0); }`,
      }),
    );
  sheet.frustumCulled = false;
  s.add(sheet);
  gl.setRenderTarget(t);
  gl.render(s, new OrthographicCamera(-1, 1, 1, -1, 0, 1));
  gl.setRenderTarget(null);
  // The picture has -z in its middle, and three.js looks for +x there.
  t.texture.mapping = EquirectangularReflectionMapping;
  const p = new PMREMGenerator(gl),
    out = p.fromEquirectangular(t.texture).texture;
  p.dispose();
  t.dispose();
  return out;
}

function banner(words: string): Texture {
  const c = document.createElement('canvas');
  c.width = 1536;
  c.height = 202;
  const g = c.getContext('2d')!;
  g.fillStyle = '#3e20be';
  g.fillRect(0, 0, 1536, 202);
  const hues = ['#ffb000', '#ff6a00', '#de241c', '#faf6ec'];
  for (let i = 0; i < 48; i++)
    for (const y of [0, 178]) {
      g.fillStyle = hues[(i * 7 + (y ? 2 : 0)) % 4];
      g.beginPath();
      const x = i * 32;
      if ((i + (y ? 1 : 0)) % 2) g.moveTo(x, y), g.lineTo(x + 32, y), g.lineTo(x + 16, y + 24);
      else g.moveTo(x, y + 24), g.lineTo(x + 32, y + 24), g.lineTo(x + 16, y);
      g.fill();
    }
  g.fillStyle = '#faf6ec';
  g.font = '800 124px system-ui, Roboto, Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(words, 768, 106);
  return new CanvasTexture(c);
}

async function open() {
  await zwo.ready();
  const say = SAY[zwo.pt ? 'pt' : 'en'],
    root = document.documentElement,
    canvas = $<HTMLCanvasElement>('road'),
    set = (at: string) => (root.dataset.at = at),
    fail = (words: string) => {
      $('none').textContent = words;
      $('none').hidden = false;
      set('none');
      zwo.painted();
    };
  root.lang = zwo.pt ? 'pt' : 'en';
  for (const [id, words] of Object.entries({ about: say.about, go: say.go, lie: say.lie, again: say.again, send: say.send, paused: say.paused, goon: say.on })) $(id).textContent = words;
  $('send').hidden = !zwo.can('share');
  $('brake').setAttribute('aria-label', say.brake);
  for (const id of ['wheel', 'left', 'right', 'gas', 'gate'] as const) $(id).setAttribute('aria-label', say.names[id]);

  /** The page lying down: how wide and how high it is, and whether it had to be turned for that. */
  const lying = { w: 1, h: 1, turned: false };
  const lay = () => {
    const w = innerWidth || 1,
      h = innerHeight || 1,
      i = zwo.insets,
      st = $('stage').style;
    lying.turned = h > w && !(DEV && q.has('cover'));
    [lying.w, lying.h] = lying.turned ? [h, w] : [w, h];
    st.width = `${lying.w}px`;
    st.height = `${lying.h}px`;
    // Turned to the right: what was the top of the phone is now on the left.
    st.transform = lying.turned ? `translateX(${w}px) rotate(90deg)` : '';
    const [t, r, b, l] = lying.turned ? [i.right, i.bottom, i.left, i.top] : [i.top, i.right, i.bottom, i.left],
      small = lying.h;
    for (const [k, v] of Object.entries({ t, b, l: l + 16, r: r + 18, wheel: Math.min(small * 0.54, 250), foot: Math.min(small * 0.285, 128) })) root.style.setProperty(`--${k}`, `${v}px`);
  };
  /** Where a finger is on the page as it lies. */
  const on = (e: { clientX: number; clientY: number }) => (lying.turned ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY });
  lay();
  zwo.on('insets', lay);

  let gl: WebGLRenderer;
  try {
    gl = new WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: DEV && (q.has('still') || q.has('cover')) });
  } catch {
    return fail(say.none);
  }
  let files: Files;
  try {
    files = await bring((part) => {
      zwo.progress(part);
      $('load').style.setProperty('--part', String(part));
    });
  } catch (e) {
    console.error(e);
    return fail(say.failed);
  }

  // ---- the place
  const way = new Way(files.way);
  setAir(files.way.sun);
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  scene.fog = new FogExp2(0xffffff, 1);
  scene.environment = around(gl, files.air);
  scene.environmentIntensity = 0.92;
  scene.environmentRotation.y = -Math.PI / 2;
  const sun = new DirectionalLight(0xffffff, 5.4);
  sun.color.setRGB(1.0, 0.735, 0.47);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(2048);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.035;
  sun.shadow.radius = 2.2;
  scene.add(sun, sun.target);
  const strong = Math.min(devicePixelRatio, 3) >= 2 || DEV;
  const standing = new Standing(files, way, strong ? 1 : 0.6);
  const line = way.long - 120;
  scene.add(makeSky(files.sky), makeLand(files, way), makeRoad(files, way), makeRail(way), standing.group, makeGate(way, 80, banner('LEBA')), makeGate(way, line, banner(zwo.pt ? 'CHEGADA' : 'FINISH')));

  // ---- who races
  const liveries = [...new Set(WHO)],
    bodies = WHO.slice(0, GRID).map((w, i) => new Body(files, files.liveries[liveries.indexOf(w)], i === 0));
  for (const b of bodies) scene.add(b.root);
  const dust = new Dust(),
    marks = new Marks();
  scene.add(dust.mesh, marks.mesh);
  const eye = new Eye(),
    film = new Film(gl),
    sound = new Sound();
  eye.calm = zwo.calm;

  let best = zwo.storage.get('best', 0),
    races = zwo.storage.get('races', 0),
    level = zwo.storage.get('level', 0.35);
  let race = new Race(way, hear, level),
    paused = false,
    left = 0,
    said = 0;
  const want: Steer = { turn: 0, brake: 0, gas: 0, gear: 'N' };

  function word(words: string) {
    const w = $('word');
    w.textContent = words;
    w.classList.remove('on');
    void w.offsetWidth;
    w.classList.add('on');
  }
  function hear(e: Heard) {
    if (e.kind === 'hit') {
      sound.hit(e.hard);
      eye.bump(0.4 + e.hard);
      dust.sparks(race.me, e.side, e.hard);
      zwo.haptic(e.hard > 0.3 ? 'firm' : 'light');
    } else if (e.kind === 'touch') {
      sound.hit(e.hard * 0.5);
      eye.bump(0.3 + e.hard * 0.5);
      zwo.haptic('light');
    } else if (e.kind === 'passed') {
      const p = $('place');
      if (e.place < +(p.dataset.n ?? 9)) {
        p.classList.remove('up');
        void p.offsetWidth;
        p.classList.add('up');
        zwo.haptic('light');
      }
    } else if (e.kind === 'stuck') {
      if (!stuck && taught < 6) {
        taught++;
        zwo.storage.set('taught', taught);
        tell(say.toR);
      }
      stuck = true;
    } else if (e.kind === 'done') done();
  }

  // ---- hands and feet
  let by = zwo.storage.get<'wheel' | 'arrows'>('by', 'wheel');
  const showBy = () => {
    root.dataset.by = by;
    $('by').textContent = by === 'wheel' ? say.arrows : say.wheel;
  };
  showBy();
  $('by').addEventListener('click', () => {
    by = by === 'wheel' ? 'arrows' : 'wheel';
    zwo.storage.set('by', by);
    showBy();
  });
  /** How far the wheel goes to each side, in degrees. */
  const LOCK = 135;
  let angle = 0,
    grip: { id: number; last: number } | null = null,
    side = 0;
  const wheel = $('wheel');
  const around_ = (e: PointerEvent) => {
    const p = on(e),
      size = wheel.offsetWidth,
      cx = wheel.offsetLeft + size / 2,
      cy = wheel.offsetTop + size / 2;
    return { a: (Math.atan2(p.x - cx, -(p.y - cy)) * 180) / Math.PI, far: Math.hypot(p.x - cx, p.y - cy) / size };
  };
  const captured = (el: HTMLElement, down: (e: PointerEvent) => void, move: ((e: PointerEvent) => void) | null, up: (e: PointerEvent) => void) => {
    let id = -1;
    el.addEventListener('pointerdown', (e) => {
      sound.wake();
      if (id !== -1) return;
      id = e.pointerId;
      el.setPointerCapture?.(id);
      e.preventDefault();
      down(e);
    });
    if (move) el.addEventListener('pointermove', (e) => e.pointerId === id && move(e));
    const end = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = -1;
      sound.wake();
      up(e);
    };
    for (const k of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(k, end);
  };
  captured(
    wheel,
    (e) => (grip = { id: e.pointerId, last: around_(e).a }),
    (e) => {
      if (!grip) return;
      const { a, far } = around_(e);
      let d = a - grip.last;
      d -= Math.round(d / 360) * 360;
      grip.last = a;
      // Over the middle a small move is half a turn, and says nothing.
      if (far > 0.1) angle = clamp(angle + d, -LOCK, LOCK);
    },
    () => (grip = null),
  );
  const pressed = { left: 0, right: 0 };
  for (const id of ['left', 'right'] as const) {
    const set_ = (v: number) => {
      pressed[id] = v;
      $(id).classList.toggle('on', !!v);
      side = pressed.right - pressed.left;
    };
    captured($(id), () => set_(1), null, () => set_(0));
  }
  /** A pedal goes down as far as the foot is up on it. */
  const feet = { gas: 0, brake: 0 };
  for (const id of ['gas', 'brake'] as const) {
    const el = $(id),
      push = (e: PointerEvent) => {
        const box = el.getBoundingClientRect(),
          up = lying.turned ? (e.clientX - box.left) / box.width : 1 - (e.clientY - box.top) / box.height;
        feet[id] = clamp(0.42 + up * 0.78, 0.35, 1);
      };
    captured(el, push, push, () => (feet[id] = 0));
  }
  // The lever.
  const GEARS: Gear[] = ['P', 'R', 'N', 'D'],
    gate = $('gate'),
    letters = [...gate.querySelectorAll('b')],
    /** Where each of them is on the gate, from its top. */
    spot = (i: number) => 0.2 + i * 0.2;
  letters.forEach((b, i) => (b.style.top = `${spot(i) * 100}%`));
  function shift(g: Gear, felt = true) {
    if (want.gear !== g && felt) {
      sound.click();
      zwo.haptic('light');
    }
    want.gear = g;
    letters.forEach((b, i) => b.classList.toggle('on', GEARS[i] === g));
    gate.style.setProperty('--at', String(spot(GEARS.indexOf(g))));
    if (g === 'R' && stuck) hush();
    if (g === 'D' && root.dataset.at === 'count') hush();
  }
  const along_ = (e: PointerEvent) => {
    const box = gate.getBoundingClientRect();
    return clamp(lying.turned ? 1 - (e.clientX - box.left) / box.width : (e.clientY - box.top) / box.height, spot(0), spot(3));
  };
  const slide = (e: PointerEvent) => {
    const v = along_(e);
    shift(GEARS[Math.round((v - spot(0)) / 0.2)]);
    gate.classList.add('held');
    gate.style.setProperty('--at', String(v));
  };
  captured(gate, slide, slide, () => {
    gate.classList.remove('held');
    shift(want.gear, false);
  });
  const keys = new Set<string>();
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || !/^(Arrow|Key[ASDWPRNE]|Space)/.test(e.code)) return;
    if (e.code !== 'Space' || root.dataset.at === 'race') e.preventDefault();
    sound.wake();
    keys.add(e.code);
    if (e.repeat) return;
    if (e.code === 'KeyP' || e.code === 'KeyR' || e.code === 'KeyN') shift(e.code[3] as Gear);
    if (e.code === 'KeyE') shift('D');
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  /** What all of that comes to, a frame at a time. */
  function hands(dt: number) {
    const l = keys.has('ArrowLeft') || keys.has('KeyA'),
      r = keys.has('ArrowRight') || keys.has('KeyD'),
      turn = side || (r ? 1 : 0) - (l ? 1 : 0),
      fast = clamp(race.me.fwd / 40);
    if (!grip) {
      // Arrows turn the same wheel, slower the faster it goes. Let go, it comes back by itself.
      if (turn) angle = clamp(angle + turn * dt * (Math.sign(angle) === -turn ? 620 : 330 - 130 * fast), -LOCK, LOCK);
      else angle *= Math.exp(-dt * (7 + 5 * fast));
      if (Math.abs(angle) < 0.2) angle = 0;
    }
    const v = angle / LOCK;
    want.turn = Math.sign(v) * Math.abs(v) ** 1.2;
    wheel.style.setProperty('--turn', angle.toFixed(1));
    for (const id of ['gas', 'brake'] as const) {
      const key = id === 'gas' ? keys.has('ArrowUp') || keys.has('KeyW') : keys.has('ArrowDown') || keys.has('KeyS') || keys.has('Space'),
        to = Math.max(feet[id], key ? 1 : 0),
        now = want[id];
      want[id] = Math.abs(to - now) < 0.01 ? to : now + (to - now) * (1 - Math.exp(-dt * (id === 'gas' ? 13 : 20)));
      $(id).style.setProperty('--push', want[id].toFixed(2));
    }
  }
  canvas.addEventListener('pointerdown', () => sound.wake());
  addEventListener('pointerup', () => sound.wake());
  const letGo = () => {
    grip = null;
    side = pressed.left = pressed.right = 0;
    $('left').classList.remove('on');
    $('right').classList.remove('on');
    feet.gas = feet.brake = 0;
    keys.clear();
  };
  addEventListener('blur', letGo);
  addEventListener('contextmenu', (e) => e.preventDefault());

  // ---- a word of help, when there is need of it
  let stuck = false,
    taught = zwo.storage.get('taught', 0);
  const tell = (words: string) => {
    $('tip').textContent = words;
    $('tip').classList.add('on');
  };
  const hush = () => {
    stuck = false;
    $('tip').classList.remove('on');
  };

  // ---- the order of things
  function begin() {
    race = new Race(way, hear, level);
    for (const b of bodies) b.shared.dust.value = 0.12;
    letGo();
    angle = 0;
    shift('N', false);
    left = 3.6;
    said = 4;
    eye.go('chase');
    set('count');
    hush();
    tell(say.toD);
  }
  function done() {
    const ms = Math.round(race.me.finished * 1000),
      n = race.me.place,
      record = !best || ms < best;
    if (record) best = ms;
    races++;
    // Whoever wins meets better drivers the next time, and whoever comes last meets slower ones.
    level = clamp(level + [0.12, 0.04, 0, -0.05, -0.10][n - 1], 0.1, 0.95);
    zwo.storage.set('best', best);
    zwo.storage.set('races', races);
    zwo.storage.set('level', level);
    if (zwo.can('leaderboard')) zwo.leaderboard.submit({ board: 'stage', score: ms }).catch(() => {});
    letGo();
    eye.go('end');
    $('won').textContent = n === 1 ? say.first : say.place(n);
    $('time').textContent = record ? say.best(clock(ms)) : say.time(clock(ms), clock(best));
    $('send').textContent = say.send;
    zwo.haptic(n === 1 ? 'win' : 'firm');
    set('end');
  }
  $('go').addEventListener('click', () => {
    sound.wake();
    begin();
  });
  $('again').addEventListener('click', () => {
    sound.wake();
    begin();
  });
  $('send').addEventListener('click', () => {
    void zwo.share({ title: 'Leba', text: say.card(clock(race.me.finished * 1000), race.me.place) }).then((ok) => ok && ($('send').textContent = say.sent));
  });
  function resume() {
    paused = false;
    delete root.dataset.paused;
    sound.rest(false);
    was = 0;
  }
  zwo.on('pause', () => {
    sound.rest(true);
    letGo();
    if (root.dataset.at === 'load') return;
    paused = true;
    root.dataset.paused = '';
  });
  zwo.on('resume', () => {
    // On the menu and at the end there is nothing to be ready for.
    if (!/race|count/.test(root.dataset.at!)) resume();
  });
  $('stop').addEventListener('click', resume);

  // ---- what is written over it
  const dots = race.cars.map((_, i) => {
    const d = document.createElement('i');
    if (!i) d.className = 'me';
    return d;
  });
  $('line').append(...dots.slice(1), dots[0]);
  let wrote = '';
  function hud() {
    const { me } = race,
      now = `${me.place} ${Math.round(me.fwd * 3.6)} ${Math.floor(race.time * 10)}`;
    if (now === wrote) return;
    wrote = now;
    if ($('place').dataset.n !== String(me.place)) {
      $('place').dataset.n = String(me.place);
      $('place').innerHTML = `${me.place}<small>/${GRID}</small>`;
    }
    $('speed').innerHTML = `${Math.round(Math.abs(me.fwd) * 3.6)}<small>km/h</small>`;
    $('clock').textContent = clock(race.time * 1000).slice(0, -1);
    race.cars.forEach((c, i) => (dots[i].style.left = `${clamp(c.s / race.end) * 100}%`));
  }

  // ---- drawing
  const sharp = new Sharp(Math.min(devicePixelRatio, DEV && q.has('dpr') ? 9 : 2), 0.8);
  let slow = 0;
  function fit() {
    lay();
    const { w, h } = lying;
    eye.cam.aspect = w / h;
    eye.cam.updateProjectionMatrix();
    film.setSize(w, h, sharp.now);
  }
  if (DEV && q.has('level')) film.level = +q.get('level')!;
  fit();
  let sized = `${innerWidth} ${innerHeight}`;
  const lit = way.f.lit,
    at = new Vector3();
  const lightAt = (c: { s: number; off: number }) => {
    const i = clamp(Math.round(c.s / 2), 0, way.n - 1),
      k = clamp(Math.round((c.off / way.f.wide + 1) * 2), 0, 4);
    return [+lit[i][k] / 9, way.f.sky[i] / 99];
  };
  let owed = 0,
    was = 0;

  function tick(dt: number) {
    const state = root.dataset.at;
    hands(dt);
    if (state === 'count') {
      left -= dt;
      const n = Math.ceil(left);
      if (n < said && n <= 3) {
        said = n;
        word(n > 0 ? String(n) : say.start);
        sound.beep(n <= 0);
        zwo.haptic(n > 0 ? 'light' : 'firm');
        if (n <= 0) {
          race.go();
          set('race');
        }
      }
    }
    if (race.started || state === 'count') {
      owed = Math.min(owed + dt, 0.1);
      while (owed >= STEP) {
        race.step(want);
        owed -= STEP;
      }
    }
    if (state === 'race' && !stuck) {
      const s = race.me.s;
      if (want.gear === 'N' || want.gear === 'P') {
        if (race.time > 1.2 && race.me.fwd < 2) tell(say.toD);
      } else if (races < 2 && s > 400 && s < 560) tell(say.slow);
      else if ($('tip').classList.contains('on')) hush();
    }
    const { me } = race;
    race.cars.forEach((c, i) => {
      const b = bodies[i],
        [u, k] = lightAt(c);
      b.pose(c, u, k, dt);
      const near = Math.abs(c.s - me.s);
      b.root.visible = near < 420;
      if (race.started && near < 90) {
        dust.from(c, dt, i === 0);
        marks.from(c);
      }
      b.shared.dust.value = Math.min(1, b.shared.dust.value + dt * (0.0035 + c.rough * 0.03) * Math.min(1, c.fwd / 15));
    });
    dust.tick(dt);
    eye.tick(dt, me, way);
    sound.tick(dt, me.fwd, me.gas, me.gear === 'D' || me.gear === 'R', me.slide, me.rough, state === 'race' || state === 'count' || state === 'end');
    // The shadow goes with the car, in whole points, or its edges would crawl.
    const S = eye.shot === 'chase' ? 34 : 14,
      p = at.set(me.x + Math.sin(me.yaw) * (eye.shot === 'chase' ? 20 : 0), me.y, me.z - Math.cos(me.yaw) * (eye.shot === 'chase' ? 20 : 0)),
      cam = sun.shadow.camera;
    if (cam.right !== S) {
      Object.assign(cam, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 260 });
      cam.updateProjectionMatrix();
    }
    sun.target.position.copy(p);
    sun.position.copy(p).addScaledVector(SUN, 130);
    sun.updateMatrixWorld();
    sun.target.updateMatrixWorld();
    const step = (S * 2) / sun.shadow.mapSize.x,
      right = new Vector3().setFromMatrixColumn(sun.shadow.camera.matrixWorld, 0),
      over = new Vector3().setFromMatrixColumn(sun.shadow.camera.matrixWorld, 1);
    for (const a of [right, over]) {
      const d = p.dot(a),
        off = d - Math.round(d / step) * step;
      sun.position.addScaledVector(a, -off);
      sun.target.position.addScaledVector(a, -off);
    }
    standing.look(eye.cam.position, slow > 1 ? 0.6 : 1);
    if (state !== 'menu') hud();
  }
  const draw = (dt: number, still = false) => film.draw(scene, eye.cam, dt, 0, still);

  function frame(t: number) {
    requestAnimationFrame(frame);
    if (paused) return;
    const ms = was ? t - was : 16.7;
    was = t;
    const size = `${innerWidth} ${innerHeight}`;
    if (size !== sized) {
      sized = size;
      fit();
    }
    // A phone that cannot keep up gives up what is seen least first: the smear, then the points.
    if (sharp.frame(ms)) {
      slow++;
      if (slow === 1) film.level = 1;
      if (slow === 2) {
        film.level = 0;
        sun.shadow.mapSize.setScalar(1024);
        sun.shadow.map?.dispose();
        sun.shadow.map = null;
      }
      fit();
    }
    const dt = Math.min(ms / 1000, 0.05);
    tick(dt);
    draw(dt);
  }
  // Everything that was only on the graphics is made again, and drawn at once.
  canvas.addEventListener('webglcontextrestored', () =>
    setTimeout(() => {
      scene.environment = around(gl, files.air);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      fit();
      draw(1 / 60, true);
    }),
  );

  if (DEV) Object.assign(window, { t: { get race() { return race; }, eye, film, gl, scene, bodies, tick, draw, begin, want, way, set, sun, dust, zwo, shift, feet, hands: (v: number) => (angle = v * LOCK) } });
  if (DEV && q.has('cover')) {
    race.me.put(826, 0.2);
    eye.go('cover');
    tick(1 / 60);
    draw(1 / 60, true);
    set('cover');
    return;
  }
  // The first pictures are slow, for everything is made ready in them: they are drawn behind the curtain.
  gl.compile(scene, eye.cam);
  tick(1 / 60);
  draw(1 / 60);
  set('menu');
  zwo.painted(gl.getContext());
  if (!(DEV && q.has('still'))) requestAnimationFrame(frame);
}
void open();
