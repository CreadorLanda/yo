// The race on the page: the touches, the words, the clock, and what is kept.
import { zwo, type Player } from '@zwosocial/games';
import { CanvasTexture, DirectionalLight, EquirectangularReflectionMapping, FogExp2, HalfFloatType, Mesh, OrthographicCamera, type Object3D, PlaneGeometry, PMREMGenerator, PCFShadowMap, Scene, ShaderMaterial, Vector3, WebGLRenderer, WebGLRenderTarget, type Texture } from 'three';
import { runsPhysics } from '../../../sdk/world/src/too-old';
import { Beat, strengthHere } from '../../../sdk/world/src/strength';
import { GRADES, Keeper, MOST, OF } from './grade';
import { setAir, SUN } from './air';
import { Body } from './car';
import { MAKES, RALLY, type Make } from './shape';
import { GRID, LOCK, Race, STEP, turned, type Car, type Gear, type Heard, type Steer } from './drive';
import { Dust, Marks } from './dust';
import { Friends, PATIENCE } from './friends';
import { bring, fetched, halved, WHO, type Files } from './files';
import { LIGHT, makeGate, makeLand, makeRail, makeRoad, makeSky, makeStanding, lighter } from './mountain';
import { Eye, Film } from './sight';
import { Sound } from './sound';
import { clamp, Way, type Course } from './way';

/** Set by the build: true on a page of one's own, false in what is published. */
declare const DEV: boolean;
type Place = Pick<Car, 'x' | 'y' | 'z' | 'yaw' | 'wheel'>;
const q = new URLSearchParams(location.search);
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const SAY = {
  pt: {
    about: { bends: 'Os ganchos da Serra da Leba, como são, com o sol a pôr-se.', whole: 'A serra inteira, do planalto à planície, mil metros mais abaixo.' },
    map: 'Estrada © colaboradores do OpenStreetMap, por Overture Maps. Relevo: Terrain Tiles (SRTM).',
    course: { bends: 'Os ganchos', whole: 'A serra toda' },
    go: 'Correr',
    brake: 'Travar',
    toD: 'Ponha a caixa em D',
    toR: 'Preso! Ponha em R e recue',
    slow: 'Trave antes dos ganchos',
    lie: 'Vire o telemóvel de lado',
    wheel: 'Conduzir com volante',
    arrows: 'Conduzir com setas',
    old: (agent: string) => `Este jogo precisa de uma versão mais recente.\n${/Android/.test(agent) ? 'Atualize o Android System WebView na Play Store' : /iPhone|iPad|iPod/.test(agent) ? 'Atualize o iOS nas Definições' : 'Atualize o navegador'} e volte a tentar.`,
    pals: 'Com amigos',
    leave: 'Sair da sala',
    invite: 'Convidar',
    start2: 'Começar a corrida',
    duel: 'Começar o duelo',
    alone: 'À espera de amigos',
    waits: (n: string) => `À espera de ${n}`,
    running: 'Corrida a decorrer',
    away: 'ausente',
    road: 'na estrada',
    out: 'não chegou',
    wonDuel: 'Ganhou o duelo!',
    lostDuel: (n: string) => `${n} ganhou o duelo`,
    graphics: 'Gráficos',
    graded: ['automáticos', 'leves', 'médios', 'máximos'],
    late: 'O tempo acabou',
    gave: 'Desistiu da corrida',
    short: 'Não chegou à meta',
    quit: 'Desistir',
    sure: 'Tem a certeza?',
    by: (n: string) => `modelo de ${n}, CC BY`,
    before: 'Carro anterior',
    after: 'Carro seguinte',
    like: { car: 'Carro de rali. Rápido em tudo.', coupe: 'Coupé. Curvas e nada mais.', sedan: 'Berlina de todos os dias. Nunca para.', hatch: 'Citadino. Leve e ágil.', trail: 'Jipe clássico. Chega a qualquer aldeia.', kupapata: 'Três rodas e muita fé.', van: 'Quatro filas de bancos. Alta e pesada.', jeep: 'Militar. A terra não o trava.', lux: 'Berlina. A mais veloz a direito.', suv: 'Sete lugares. Firme em qualquer piso.' },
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
    about: { bends: 'The bends of Serra da Leba, as they are, with the sun going down.', whole: 'The whole mountain, from the plateau to the plain, a thousand metres below.' },
    map: 'Road © OpenStreetMap contributors, through Overture Maps. Heights: Terrain Tiles (SRTM).',
    course: { bends: 'The bends', whole: 'The whole pass' },
    go: 'Race',
    brake: 'Brake',
    toD: 'Put it in D',
    toR: 'Stuck! Put it in R and go back',
    slow: 'Brake before the hairpins',
    lie: 'Turn the phone on its side',
    wheel: 'Drive with the wheel',
    arrows: 'Drive with arrows',
    old: (agent: string) => `This game needs a newer version.\n${/Android/.test(agent) ? 'Update Android System WebView in the Play Store' : /iPhone|iPad|iPod/.test(agent) ? 'Update iOS in Settings' : 'Update your browser'} and try again.`,
    pals: 'With friends',
    leave: 'Leave the room',
    invite: 'Invite',
    start2: 'Start the race',
    duel: 'Start the duel',
    alone: 'Waiting for friends',
    waits: (n: string) => `Waiting for ${n}`,
    running: 'A race is on',
    away: 'away',
    road: 'on the road',
    out: 'did not arrive',
    wonDuel: 'You won the duel!',
    lostDuel: (n: string) => `${n} won the duel`,
    graphics: 'Graphics',
    graded: ['automatic', 'light', 'medium', 'maximum'],
    late: 'Time is up',
    gave: 'You gave up the race',
    short: 'You did not arrive',
    quit: 'Give up',
    sure: 'Are you sure?',
    by: (n: string) => `model by ${n}, CC BY`,
    before: 'Previous car',
    after: 'Next car',
    like: { car: 'Rally car. Quick at everything.', coupe: 'Coupe. Bends and nothing else.', sedan: 'Everyday saloon. It never stops.', hatch: 'City car. Light and nimble.', trail: 'Classic off-roader. Gets to any village.', kupapata: 'Three wheels and a lot of faith.', van: 'Four rows of seats. Tall and heavy.', jeep: 'Military. Earth does not slow it.', lux: 'Saloon. The fastest in a straight line.', suv: 'Seven seats. Steady on any ground.' },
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
  for (const [id, words] of Object.entries({ map: say.map, go: say.go, lie: say.lie, again: say.again, send: say.send, paused: say.paused, goon: say.on })) $(id).textContent = words;
  $('quit').textContent = say.quit;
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

  // How much is drawn: what the person asked for, or what this phone bore the last time, or a guess.
  const asked_ = zwo.storage.get<number>('graphics', -1),
    known = zwo.storage.get<{ at: number; most: number; on: number } | null>('bears', null),
    /** After a week it may try again what was too much: it may have been hot, or busy. */
    fresh = !!known && Date.now() - known.on < 7 * 86400e3,
    kind = strengthHere(),
    weak = kind === 'weak',
    most = OF[kind],
    beat = new Beat(weak ? 30 : 60),
    keeper = new Keeper(Math.min(known?.at ?? most, most), fresh ? Math.min(known.most, most) : most, weak);
  if (DEV && q.has('still')) keeper.at = 3;
  if (DEV && q.has('grade')) keeper.at = +q.get('grade')!;
  /** What the person chose, or -1 for whatever the phone bears. */
  let wish = clamp(Math.round(+asked_ || 0), -1, MOST);
  const grade = () => GRADES[wish < 0 ? keeper.at : wish];
  if (GRADES.indexOf(grade()) < 2) {
    halved();
    lighter();
  }
  // The models are opened with WebAssembly, which an old web view keeps shut.
  if (!runsPhysics()) return fail(say.old(navigator.userAgent));
  let gl: WebGLRenderer;
  try {
    gl = new WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: DEV && (q.has('still') || q.has('cover')) });
  } catch {
    return fail(say.none);
  }
  // Said at once: a game that says nothing in its first second is taken for one that is ready.
  zwo.progress(0);
  let files: Files;
  try {
    files = await bring((part) => {
      zwo.progress(part);
      $('load').style.setProperty('--part', String(part));
    }, kind !== 'whole');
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
  // A weak phone has the shade of the mountain, which is in the land, and the dark under each car.
  sun.castShadow = !weak;
  sun.shadow.mapSize.setScalar(grade().shadow);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.035;
  sun.shadow.radius = 2.2;
  scene.add(sun, sun.target);
  const standing = makeStanding(files, way),
    rail = makeRail(way);
  scene.add(makeSky(files.sky), makeLand(files, way), makeRoad(files, way), rail.group, standing.group);
  let course: Course = way.courses.find((c) => c.id === zwo.storage.get('course', 'bends')) ?? way.courses[0];
  /** The two gates of each course, made when it is first chosen. */
  const gates = new Map<string, Object3D[]>();
  function gated() {
    if (!gates.has(course.id)) gates.set(course.id, [makeGate(way, course.from + 80, banner('LEBA')), makeGate(way, course.to, banner(zwo.pt ? 'CHEGADA' : 'FINISH'))]);
    for (const [id, two] of gates) for (const g of two) id === course.id ? scene.add(g) : scene.remove(g);
  }
  gated();

  // ---- who races
  const liveries = [...new Set(WHO)],
    bodies = WHO.slice(0, GRID).map((w, i) => new Body(files.car, RALLY, files.liveries[liveries.indexOf(w)], i === 0 && !weak));
  for (const b of bodies) scene.add(b.root);
  const dust = new Dust(),
    marks = new Marks();
  scene.add(dust.mesh, marks.mesh);
  const eye = new Eye(),
    film = new Film(gl),
    sound = new Sound();
  eye.calm = zwo.calm;

  let make: Make = RALLY;
  /** Each car has a best time of its own, on each course. */
  const bestOf = () => `best-${course.id}-${make.id}`;
  let best = zwo.storage.get(bestOf(), 0),
    races = zwo.storage.get('races', 0),
    level = zwo.storage.get('level', 0.35);
  let race = new Race(way, hear, level, make, undefined, course),
    /** Where a car is shown: under the great imbondeiro, with the sun on it. */
    pose = () => race.me.put(10990, 0.2),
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
    // What a car does once its race is over is nobody's news.
    if (!/race|count/.test(root.dataset.at!)) return;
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
      if (e.place < parseInt(p.dataset.n ?? '9', 10)) {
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

  // ---- who is on the road with whom
  let friends: Friends | null = null;
  const guests = new Map<string, { id: string; body: Body | null }>();

  // ---- hands and feet
  let by = zwo.storage.get<'wheel' | 'arrows'>('by', 'wheel');
  const showBy = () => {
    root.dataset.by = by;
    $('by').textContent = friends ? say.invite : by === 'wheel' ? say.arrows : say.wheel;
    $('by').hidden = !!friends && !zwo.can('invite');
  };
  showBy();
  $('by').addEventListener('click', () => {
    if (friends) return void zwo.invite();
    by = by === 'wheel' ? 'arrows' : 'wheel';
    zwo.storage.set('by', by);
    showBy();
  });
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
      if (turn) angle = clamp(angle + turn * dt * (Math.sign(angle) === -turn ? 4.6 : 2.45 - 0.97 * fast) * LOCK, -LOCK, LOCK);
      else angle *= Math.exp(-dt * (7 + 5 * fast));
      if (Math.abs(angle) < 0.2) angle = 0;
    }
    want.turn = turned(angle);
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

  // ---- a point on the line for each car, and a name over each friend
  let dots: HTMLElement[] = [],
    tags: HTMLElement[] = [];
  function marked() {
    dots = race.cars.map((_, i) => {
      const d = document.createElement('i');
      if (!i) d.className = 'me';
      else if (rivals[i - 1]) d.style.background = friends?.who(rivals[i - 1])?.color ?? '';
      return d;
    });
    $('line').replaceChildren(...dots.slice(1), dots[0]);
    tags = rivals.map((id) => {
      const t = document.createElement('p');
      t.textContent = friends?.who(id)?.name ?? '';
      return t;
    });
    $('tags').replaceChildren(...tags);
  }
  const spot3 = new Vector3();
  function named() {
    tags.forEach((t, i) => {
      const c = race.cars[i + 1],
        far = c.s - race.me.s;
      spot3.set(c.x, c.y + c.make.tall + 0.45, c.z).project(eye.cam);
      const seen = spot3.z < 1 && Math.abs(spot3.x) < 1 && far > -4 && far < 170 && !!cast[i + 1]?.root.visible;
      t.style.visibility = seen ? 'visible' : 'hidden';
      if (seen) t.style.transform = `translate(${((spot3.x * 0.5 + 0.5) * lying.w).toFixed(1)}px,${((0.5 - spot3.y * 0.5) * lying.h).toFixed(1)}px) translate(-50%,-100%)`;
    });
  }

  // ---- the order of things
  /** Which body each car of the race has. A friend's car that has not come yet looks like one of ours. */
  let cast: Body[] = [];
  function recast() {
    for (const b of [...bodies, ...[...guests.values()].flatMap((g) => g.body ?? [])]) b.root.visible = false;
    cast = race.cars.map((_, i) => (i && friends?.go ? guests.get(rivals[i - 1])?.body : null) ?? bodies[i]);
  }
  /** The friends in this race, in the order of its cars. */
  let rivals: string[] = [];
  function begin() {
    const g = friends?.go;
    if (friends && g) {
      if (g.course !== course.id) travel(g.course);
      const mine = g.ids.indexOf(friends.room.me.id);
      rivals = g.ids.filter((_, i) => i !== mine);
      race = new Race(way, hear, level, make, {
        makes: rivals.map((id) => {
          const p = friends!.who(id);
          return p ? friends!.makeOf(p) : RALLY;
        }),
        places: [mine, ...rivals.map((id) => g.ids.indexOf(id))],
      }, course);
    } else {
      rivals = [];
      race = new Race(way, hear, level, make, undefined, course);
    }
    rivals.forEach((id) => {
      const p = friends!.who(id);
      if (p) void guest(p);
    });
    marked();
    recast();
    for (const b of cast) b.shared.dust.value = 0.12;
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
  /** Back to the menu, with a car that waits. */
  function home() {
    race = new Race(way, hear, level, make, undefined, course);
    rivals = [];
    pose();
    recast();
    marked();
    hush();
    letGo();
    eye.go('show');
    set('menu');
    lobby();
  }
  /** The race is over for this car. `why`: what to say to whoever did not arrive. */
  function done(why = '') {
    if (why) race.gaveUp = true;
    hush();
    const ms = Math.round(race.me.finished * 1000),
      n = race.me.place,
      record = !!ms && (!best || ms < best);
    if (friends) {
      friends.end(ms);
      ended = race.time;
    }
    if (record) best = ms;
    races++;
    // Whoever wins meets better drivers the next time, and whoever comes last meets slower ones.
    if (!friends && ms) level = clamp(level + [0.12, 0.04, 0, -0.05, -0.10][n - 1], 0.1, 0.95);
    zwo.storage.set(bestOf(), best);
    zwo.storage.set('races', races);
    zwo.storage.set('level', level);
    if (ms && zwo.can('leaderboard')) zwo.leaderboard.submit({ board: course.id, score: ms }).catch(() => {});
    letGo();
    eye.go('end');
    $('won').textContent = !ms ? say.short : n === 1 ? say.first : say.place(n);
    $('time').textContent = !ms ? why : record ? say.best(clock(ms)) : say.time(clock(ms), clock(best));
    $('send').textContent = say.send;
    $('send').hidden = !ms || !zwo.can('share');
    zwo.haptic(ms && n === 1 ? 'win' : 'firm');
    set('end');
    lobby();
  }

  // ---- the garage
  const own = bodies[0];
  let asked = 0,
    /** The car that was chosen is still on its way. */
    waiting = false;
  function shown(m: Make) {
    $('name').textContent = m.name;
    $('like').textContent = say.like[m.id as keyof typeof say.like];
    $('which').textContent = `${MAKES.indexOf(m) + 1}/${MAKES.length}${m.by ? ` · ${say.by(m.by)}` : ''}`;
  }
  /** Another piece of the mountain. */
  function travel(id: Course['id']) {
    course = way.courses.find((c) => c.id === id)!;
    gated();
    best = zwo.storage.get(bestOf(), 0);
    zwo.storage.set('course', id);
  }
  for (const id of ['bends', 'whole'] as const)
    $(id).addEventListener('click', () => {
      if (course.id === id) return;
      zwo.haptic('light');
      friends?.choose(id);
      travel(id);
      home();
    });
  /** Puts another car on the road, as soon as it is here. */
  async function choose(m: Make) {
    const turn = ++asked;
    shown(m);
    $('garage').toggleAttribute('data-waits', m !== RALLY);
    waiting = true;
    lobby();
    try {
      const got = m === RALLY ? null : await fetched(m.id);
      if (turn !== asked) return;
      const body = got ? new Body(got.parts, m, got.livery, !weak, true) : own;
      if (body !== bodies[0]) {
        if (bodies[0] === own) own.root.removeFromParent();
        else bodies[0].drop();
        bodies[0] = body;
        scene.add(body.root);
      }
      make = m;
      best = zwo.storage.get(bestOf(), 0);
      home();
      friends?.room.me.set('car', m.id);
      zwo.storage.set('make', m.id);
    } catch {
      // It did not come: the one that is there stays.
      if (turn === asked) shown(make);
    } finally {
      if (turn === asked) {
        $('garage').removeAttribute('data-waits');
        waiting = false;
        lobby();
      }
    }
  }
  /** A race begins: whatever car was on its way is too late for it. */
  function settle() {
    if (!waiting) return;
    asked++;
    waiting = false;
    $('garage').removeAttribute('data-waits');
    shown(make);
    looks = MAKES.indexOf(make);
  }
  let looks = 0;
  for (const [id, by_] of [['before', -1], ['after', 1]] as const) {
    $(id).setAttribute('aria-label', say[id]);
    $(id).addEventListener('click', () => {
      if (root.dataset.at === 'end') {
        eye.go('show');
        set('menu');
      }
      looks = (looks + by_ + MAKES.length) % MAKES.length;
      zwo.haptic('light');
      void choose(MAKES[looks]);
    });
  }
  shown(RALLY);
  pose();
  recast();
  marked();
  lobby();
  looks = Math.max(0, MAKES.findIndex((m) => m.id === zwo.storage.get('make', 'car')));
  if (looks && !(DEV && q.has('cover'))) await choose(MAKES[looks]);

  // ---- the room
  /** When this car arrived, in the time of the race. */
  let ended = 0;
  const line_ = (p: { name: string; color: string }, words: string) => {
    const li = document.createElement('li'),
      dot = document.createElement('i'),
      name = document.createElement('span'),
      what = document.createElement('b');
    dot.style.background = p.color;
    name.textContent = p.name;
    what.textContent = words;
    li.append(dot, name, what);
    return li;
  };
  /** Writes who is here, how the race went, and what can be done about it. */
  function lobby() {
    root.toggleAttribute('data-room', !!friends);
    showBy();
    $('pals').textContent = friends ? say.leave : say.pals;
    $('pals').hidden = !zwo.can('rooms');
    for (const c of way.courses) {
      const b = $<HTMLButtonElement>(c.id);
      b.textContent = `${say.course[c.id]} · ${Math.round((c.to - c.from) / 1000)} km`;
      b.setAttribute('aria-pressed', String(c.id === course.id));
      b.disabled = !!friends && !friends.room.isHost;
    }
    $('about').textContent = say.about[course.id];
    const go = $<HTMLButtonElement>('go'),
      again = $<HTMLButtonElement>('again');
    if (!friends) {
      go.textContent = say.go;
      again.textContent = say.again;
      again.disabled = false;
      go.disabled = waiting;
      return;
    }
    const { room, ready } = friends,
      running = !!friends.go && !friends.over && room.time() - friends.go.at < { bends: 600_000, whole: 2_400_000 }[friends.go.course],
      two = ready.length === 2,
      words = running ? say.running : room.isHost ? (ready.length < 2 ? say.alone : two ? say.duel : say.start2) : say.waits(room.host?.name ?? '…');
    for (const b of [go, again]) {
      b.textContent = words;
      b.disabled = waiting || running || !room.isHost || ready.length < 2;
    }
    $('people').replaceChildren(...room.players.map((p) => line_(p, p.away ? say.away : friends!.makeOf(p).name)));
    if (root.dataset.at !== 'end') return;
    const all = friends.results;
    $('results').replaceChildren(...all.map((r, i) => line_(r, r.ms ? `${i + 1}.º  ${clock(r.ms)}` : friends!.over ? say.out : say.road)));
    const place = all.findIndex((r) => r.isMe);
    if (all.length === 2 && all[0].ms) $('won').textContent = place === 0 ? say.wonDuel : say.lostDuel(all[0].name);
    else if (all[place]?.ms) $('won').textContent = place === 0 ? say.first : say.place(place + 1);
  }
  /** Brings the car that a friend drives. In a duel it is the whole one; with more on the road, the light one. */
  async function guest(p: Player) {
    if (!friends || p.isMe) return;
    const m = friends.makeOf(p),
      was = guests.get(p.id);
    if (was?.id === m.id) return;
    const slot = { id: m.id, body: was?.body ?? null };
    guests.set(p.id, slot);
    const got = m === RALLY ? { parts: files.car, livery: files.liveries[1 + (p.seat ?? 0) % 3] } : await fetched(m.id).catch(() => null);
    if (guests.get(p.id) !== slot) return;
    if (!got) {
      // Asked for again when the next race begins.
      slot.id = '';
      return;
    }
    slot.body?.drop();
    slot.body = new Body(got.parts, m, got.livery, GRADES.indexOf(grade()) >= 3 && friends!.room.players.length <= 2, m !== RALLY);
    slot.body.root.visible = false;
    scene.add(slot.body.root);
    if (rivals.includes(p.id)) recast();
  }
  function forget(id: string) {
    guests.get(id)?.body?.drop();
    guests.delete(id);
  }
  async function meet() {
    const pals = $<HTMLButtonElement>('pals');
    pals.disabled = true;
    const room = await zwo.rooms.join().catch(() => null);
    pals.disabled = false;
    if (!room) return;
    settle();
    friends = new Friends(room, {
      change: lobby,
      car: (p) => void guest(p),
      gone: (p) => {
        // Their car is taken off the road.
        const c = race.ghosts[rivals.indexOf(p.id)];
        forget(p.id);
        if (!c) return;
        c.gone = true;
        recast();
      },
      go: () => {
        if (paused) resume();
        settle();
        begin();
      },
      course: (id) => {
        if (id === course.id || !/menu|end/.test(root.dataset.at!)) return;
        travel(id);
        home();
      },
      over: part,
    });
    room.me.set('car', make.id);
    if (room.isHost) friends.choose(course.id);
    else if (friends.course !== course.id) travel(friends.course);
    room.players.forEach((p) => void guest(p));
    // Whatever race was on was one alone.
    home();
  }
  /** Alone again. */
  function part() {
    if (!friends) return;
    friends = null;
    [...guests.keys()].forEach(forget);
    home();
  }
  $('pals').addEventListener('click', () => {
    sound.wake();
    if (friends) {
      const { room } = friends;
      part();
      room.leave();
    } else void meet();
  });
  for (const id of ['go', 'again'])
    $(id).addEventListener('click', () => {
      sound.wake();
      if (friends) friends.call();
      else begin();
    });
  // Out of a race, with two touches: one alone may be the side of a hand.
  let sure: ReturnType<typeof setTimeout> | undefined;
  const calm = () => {
    clearTimeout(sure);
    sure = undefined;
    $('quit').textContent = say.quit;
  };
  $('quit').addEventListener('click', () => {
    if (!sure) {
      $('quit').textContent = say.sure;
      sure = setTimeout(calm, 2600);
      return;
    }
    calm();
    if (friends && rivals.length) done(say.gave);
    else home();
  });
  const told = () => {
    $('graphics').textContent = `${say.graphics}: ${say.graded[wish < 0 ? 0 : wish < 2 ? 1 : wish < 4 ? 2 : 3]}`;
  };
  $('graphics').addEventListener('click', () => {
    // Whatever the phone bears, light, medium, everything.
    wish = wish < 0 ? 1 : wish < 2 ? 3 : wish < 4 ? MOST : -1;
    zwo.storage.set('graphics', wish);
    zwo.haptic('light');
    keeper.forget();
    fit();
    told();
  });
  told();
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
  let wrote = '';
  function hud() {
    const { me } = race,
      now = `${me.place} ${Math.round(me.fwd * 3.6)} ${Math.floor(race.time * 10)}`;
    if (now === wrote) return;
    wrote = now;
    if ($('place').dataset.n !== `${me.place}/${race.cars.length}`) {
      $('place').dataset.n = `${me.place}/${race.cars.length}`;
      $('place').innerHTML = `${me.place}<small>/${race.cars.length}</small>`;
    }
    $('speed').innerHTML = `${Math.round(Math.abs(me.fwd) * 3.6)}<small>km/h</small>`;
    $('clock').textContent = `${clock(race.time * 1000).slice(0, -1)} · ${(Math.max(0, race.end - me.s) / 1000).toFixed(1).replace('.', zwo.pt ? ',' : '.')} km`;
    race.cars.forEach((c, i) => (dots[i].style.left = `${clamp((c.s - course.from) / (course.to - course.from)) * 100}%`));
  }

  // ---- drawing
  function fit() {
    lay();
    const { w, h } = lying;
    eye.cam.aspect = w / h;
    eye.cam.updateProjectionMatrix();
    const g = grade();
    film.grade = g;
    film.setSize(w, h, Math.min(devicePixelRatio, DEV && q.has('dpr') ? 9 : g.points));
    if (sun.shadow.mapSize.x !== g.shadow) {
      sun.shadow.mapSize.setScalar(g.shadow);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
  }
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
  /** Where each car was one step ago. What is drawn is between the two, or at 30 pictures a second it would tremble. */
  const before = new Map<Car, Place>();
  const place = ({ x, y, z, yaw, wheel }: Place): Place => ({ x, y, z, yaw, wheel });
  /** Puts the cars there for the picture, and says how to put them back for the race. */
  function between(): () => void {
    const k = owed / STEP,
      now: [Car, Place][] = [];
    for (const [c, a] of before) {
      const b = place(c);
      // Another race, or back on the road: it was not driven there.
      if (Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) > 3 || Math.abs(b.yaw - a.yaw) > 1) continue;
      now.push([c, b]);
      const go = (v: 'x' | 'y' | 'z' | 'yaw' | 'wheel') => (c[v] = a[v] + (b[v] - a[v]) * k);
      (['x', 'y', 'z', 'yaw', 'wheel'] as const).forEach(go);
    }
    return () => now.forEach(([c, b]) => Object.assign(c, b));
  }

  function tick(dt: number) {
    const state = root.dataset.at;
    hands(dt);
    if (state === 'count') {
      // With friends, everybody starts at the same moment of the same clock.
      left = friends?.go ? (friends.go.at - friends.room.time()) / 1000 : left - dt;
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
        if (owed < STEP * 2) {
          before.clear();
          for (const c of race.cars) if (!race.ghosts.includes(c)) before.set(c, place(c));
        }
        race.step(want);
        owed -= STEP;
      }
    }
    if (friends?.go && rivals.length) {
      race.ghosts.forEach((c, i) => {
        const p = friends!.who(rivals[i]);
        if (p) friends!.move(p, c, dt);
        c.finished = friends!.timeOf(rivals[i]) / 1000;
      });
      if (race.started) {
        const now = (friends.room.time() - friends.go.at) / 1000;
        if (state === 'race') race.time = Math.max(race.time, now);
        if (state === 'race' || race.time - ended < 15) friends.tell(race.me);
        // Whoever has not arrived a good while after the first is not waited for.
        if (state === 'race' && friends.first && now * 1000 > friends.first + PATIENCE[course.id]) done(say.late);
      }
    }
    if (state === 'race' && !stuck) {
      const s = race.me.s - course.from;
      if (want.gear === 'N' || want.gear === 'P') {
        if (race.time > 1.2 && race.me.fwd < 2) tell(say.toD);
      } else if (races < 2 && s > 700 && s < 860) tell(say.slow);
      else if ($('tip').classList.contains('on')) hush();
    }
    const { me } = race,
      back = between();
    race.cars.forEach((c, i) => {
      const b = cast[i],
        [u, k] = lightAt(c);
      b.pose(c, u, k, dt);
      const near = Math.abs(c.s - me.s);
      b.root.visible = near < 420 && !c.gone;
      if (race.started && near < 90 && !c.gone) {
        dust.from(c, dt, i === 0);
        marks.from(c);
      }
      b.shared.dust.value = Math.min(1, b.shared.dust.value + dt * (0.0035 + c.rough * 0.03) * Math.min(1, c.fwd / 15));
    });
    dust.tick(dt);
    eye.tick(dt, me, way);
    sound.tick(dt, (me.fwd * 58) / me.make.most, me.make.note, me.gas, me.gear === 'D' || me.gear === 'R', me.slide, me.rough, state === 'race' || state === 'count' || state === 'end');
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
    const { reach, many } = grade();
    standing.look(eye.cam.position, reach, many);
    rail.look(eye.cam.position, Math.max(0.8, reach), 1);
    if (state !== 'menu') hud();
    if (tags.length) named();
    back();
  }
  const draw = (dt: number, still = false) => film.draw(scene, eye.cam, dt, 0, still);

  function frame(t: number) {
    requestAnimationFrame(frame);
    if (paused || !beat.turn(t)) return;
    const ms = was ? t - was : 16.7;
    was = t;
    const size = `${innerWidth} ${innerHeight}`;
    if (size !== sized) {
      sized = size;
      fit();
    }
    if (wish < 0 && keeper.frame(ms, /menu|end/.test(root.dataset.at!))) {
      zwo.storage.set('bears', { at: keeper.at, most: keeper.most, on: Date.now() });
      fit();
    }
    const dt = Math.min(ms / 1000, 0.05);
    tick(dt);
    draw(dt);
  }
  /**
   * Everything that was only on the graphics is made again, and drawn at once. A phone may take the graphics while another app is
   * in front, and what is painted then comes out black: every side that the sun does not reach. So it waits to be seen.
   */
  let making = 0;
  const relight = () => {
    cancelAnimationFrame(making);
    making = requestAnimationFrame(() => {
      if (gl.getContext().isContextLost()) return;
      const was = scene.environment;
      scene.environment = around(gl, files.air);
      was?.dispose();
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      fit();
      draw(1 / 60, true);
    });
  };
  canvas.addEventListener('webglcontextrestored', relight);
  document.addEventListener('visibilitychange', () => !document.hidden && relight());

  if (DEV) Object.assign(window, { t: { get race() { return race; }, eye, film, gl, scene, bodies, tick, draw, begin, want, way, set, sun, dust, zwo, shift, feet, meet, get friends() { return friends; }, get rivals() { return rivals; }, choose: (id: string) => choose(MAKES.find((m) => m.id === id)!), hands: (v: number) => (angle = v * LOCK) } });
  if (DEV && q.has('cover')) {
    race.me.put(10990, 0.2);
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
  if (zwo.start?.room) void meet();
  if (!(DEV && q.has('still'))) requestAnimationFrame(frame);
}
void open();
