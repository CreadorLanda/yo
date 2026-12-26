import { zwo, type Room } from '@zwosocial/games';
import { burst, draw } from './draw';
import { BODY, fuse, posts, SHADOW, shadowWay, start, walk, type At, type Hot, type Round, type Runner } from './rules';
import { hush, note, wake } from './sound';

await zwo.ready();

const say = zwo.pt
  ? {
      join: 'Jogar com amigos',
      invite: 'Convidar amigos',
      alone: 'Enquanto ninguém chega, foge da sombra',
      watch: 'Estás a ver',
      ready: 'Preparar…',
      yours: 'Tens a batata: passa-a!',
      run: (who: string) => `Foge de ${who}`,
      burst: (who: string) => `Rebentou a ${who}`,
      mine: 'Rebentou-te na mão',
      won: (who: string) => `${who} ganhou`,
      me: 'Ganhaste',
      shadow: 'Sombra',
      over: 'A sala fechou',
    }
  : {
      join: 'Play with friends',
      invite: 'Invite friends',
      alone: 'Until somebody comes, run from the shadow',
      watch: 'You are watching',
      ready: 'Get ready…',
      yours: 'You have the potato: pass it!',
      run: (who: string) => `Run from ${who}`,
      burst: (who: string) => `${who} got burnt`,
      mine: 'It burst in your hands',
      won: (who: string) => `${who} won`,
      me: 'You won',
      shadow: 'Shadow',
      over: 'The room is closed',
    };
const news = document.getElementById('news')!;
const ask = document.getElementById('ask') as HTMLButtonElement;

let room: Room | null = null;
let shadow: At = [160, 60];
/** Which round this phone has put its own player in place for. */
let placed = 0;
let shown = '';

/** The app asks the person whom to play with. They may say no, and change their mind. */
async function join() {
  ask.hidden = true;
  room = await zwo.rooms.join();
  if (!room) return offer(say.join, join);
  room.on('end', () => {
    news.textContent = say.over;
    offer(say.join, join);
    room = null;
  });
  // Everybody hears of it when the potato changes hands, and when it bursts.
  room.on('state', (key, value) => {
    const here = room!;
    if (key === 'hot' && value) {
      note((value as Hot).id === here.me.id ? 7 : 3, 0.7);
      if ((value as Hot).id === here.me.id) zwo.haptic('firm');
    }
    const round = here.get<Round>('round');
    if (key !== 'round' || !round?.out.length) return;
    // Each one counts what they won, and the others see it beside the name.
    if (round.won === here.me.id) here.me.set('wins', here.me.get('wins', 0) + 1);
    const last = runners(here, round).find((r) => r.id === round.out[round.out.length - 1]);
    if (last) burst(last);
    [-2, -4, -5].forEach((step, i) => note(step, 1, i * 0.05));
    zwo.haptic(round.won === here.me.id ? 'win' : 'firm');
  });
}
function offer(words: string, then: () => void) {
  ask.textContent = words;
  ask.onclick = then;
  ask.hidden = false;
}

/** Whoever runs in the yard now. The others go smoothly from one place to the next, however their news comes. */
function runners(here: Room, round: Round | undefined): Runner[] {
  const all: Runner[] = here.players.map((player, i) => {
    const at = here.smooth(player, 'at', start(i, here.players.length)) as At;
    return { id: player.id, name: player.name, color: player.color, at, out: !!round?.out.includes(player.id), player };
  });
  if (all.length === 1)
    all.push({ id: SHADOW, name: say.shadow, color: zwo.theme.ink, at: shadow, out: !!round?.out.includes(SHADOW) });
  return all;
}

/**
 * One phone decides when the potato is lit, whom it burns and who won: the host's. If they leave, the next one is the
 * host, and goes on from what is in the room.
 */
function referee(here: Room, round: Round | undefined, hot: Hot | undefined, all: Runner[]) {
  const now = here.time();
  const give = (to: Runner[]) => here.set('hot', { id: to[Math.floor(Math.random() * to.length)].id, since: now });
  if (!round || (round.won !== undefined && now > round.lit)) {
    here.set('round', { n: (round?.n ?? 0) + 1, lit: now + 2000, out: [] } satisfies Round);
    return give(all);
  }
  if (round.won !== undefined) return;
  const left = all.filter((r) => !r.out);
  // Whoever had it left, or somebody came and the shadow is gone.
  if (!left.some((r) => r.id === hot?.id)) return give(left);
  if (now < round.lit + fuse(here, round)) return;
  const still = left.filter((r) => r.id !== hot!.id);
  const out = [...round.out, hot!.id];
  if (still.length > 1) give(still);
  here.set(
    'round',
    still.length > 1 ? { ...round, lit: now + 1500, out } : { ...round, lit: now + 3500, out, won: still[0]?.id ?? '' },
  );
}

function play(here: Room, dt: number) {
  const { me } = here;
  const round = here.get<Round>('round');
  const hot = here.get<Hot>('hot');
  const all = runners(here, round);
  if (here.isHost) referee(here, round, hot, all);
  if (!round || !hot) return;
  const now = here.time();
  const around = posts(here, round.n);
  const mine = all.find((r) => r.id === me.id);
  const lit = round.won === undefined && now > round.lit;

  if (mine && placed !== round.n) {
    // A new round: each phone puts its own player in place, and nobody else's.
    placed = round.n;
    shadow = start(1, 2);
    me.set('at', start(here.players.indexOf(me), Math.max(2, here.players.length)));
  } else if (mine) {
    mine.at = walk(mine.at, way(), hot.id === me.id, around, dt);
    me.set('at', mine.at);
    if (here.players.length === 1)
      shadow = walk(shadow, lit ? shadowWay(shadow, mine.at, hot.id === SHADOW, now) : [0, 0], hot.id === SHADOW, around, dt);
  }
  // Only the phone of whoever has the potato says that it was passed. The shadow has no phone: its host says it.
  const holder = all.find((r) => r.id === hot.id);
  if (lit && holder && now - hot.since > 600 && (holder.id === me.id || (holder.id === SHADOW && here.isHost))) {
    const touched = all.find(
      (r) => r !== holder && !r.out && Math.hypot(r.at[0] - holder.at[0], r.at[1] - holder.at[1]) < BODY * 2,
    );
    if (touched) here.set('hot', { id: touched.id, since: now });
  }

  const nameOf = (id: string) => all.find((r) => r.id === id)?.name ?? '';
  const last = round.out[round.out.length - 1];
  const left = lit ? round.lit + fuse(here, round) - now : Infinity;
  tell(
    round.won !== undefined
      ? round.won === me.id
        ? say.me
        : say.won(nameOf(round.won))
      : !lit && last
        ? last === me.id
          ? say.mine
          : say.burst(nameOf(last))
        : me.watching
          ? say.watch
          : !lit
            ? here.players.length === 1
              ? say.alone
              : say.ready
            : hot.id === me.id
              ? say.yours
              : say.run(nameOf(hot.id)),
  );
  ask.hidden = here.players.length > 1 || !zwo.can('invite');
  if (!ask.hidden && ask.textContent !== say.invite) offer(say.invite, () => void zwo.invite());
  tick(left);
  draw({ all, around, hot: round.won === undefined ? hot.id : '', heat: Math.max(0, 1 - left / 9000), me: me.id, stick });
  // There is a picture, and the app can take its cover away. Only the first time counts.
  zwo.painted();
}
function tell(words: string) {
  if (words !== shown) news.textContent = shown = words;
}

/** The potato is heard: faster and faster, until it bursts. */
let ticked = 0;
function tick(left: number) {
  const now = performance.now();
  if (left === Infinity || now - ticked < Math.max(110, Math.min(700, left / 9))) return;
  ticked = now;
  note(left < 2500 ? 11 : 9, 0.25);
}

// ---- one finger: from where it lands to where it goes is the way, and how fast. Or the arrows.

let stick: { from: At; to: At } | null = null;
const keys = new Set<string>();
function way(): At {
  const press = (one: string, two: string) => Number(keys.has(two)) - Number(keys.has(one));
  const by: At = [press('ArrowLeft', 'ArrowRight'), press('ArrowUp', 'ArrowDown')];
  if (stick) by.splice(0, 2, (stick.to[0] - stick.from[0]) / 34, (stick.to[1] - stick.from[1]) / 34);
  const far = Math.max(1, Math.hypot(...by));
  return [by[0] / far, by[1] / far];
}
addEventListener('pointerdown', (e) => {
  wake();
  if (!(e.target instanceof HTMLButtonElement)) stick = { from: [e.clientX, e.clientY], to: [e.clientX, e.clientY] };
});
addEventListener('pointermove', (e) => {
  if (!stick) return;
  stick.to = [e.clientX, e.clientY];
  // Where it landed comes along, so that turning back is always as quick.
  const far = Math.hypot(stick.to[0] - stick.from[0], stick.to[1] - stick.from[1]);
  if (far > 44) for (const i of [0, 1]) stick.from[i] += (stick.to[i] - stick.from[i]) * (1 - 44 / far);
});
for (const end of ['pointerup', 'pointercancel', 'blur']) addEventListener(end, () => (wake(), (stick = null), keys.clear()));
addEventListener('keydown', (e) => keys.add(e.key));
addEventListener('keyup', (e) => keys.delete(e.key));

// Others go on playing while this phone is away: only its sound stops, and its player stands still.
zwo.on('pause', () => ((stick = null), hush()));
zwo.on('resume', wake);

let last = performance.now();
requestAnimationFrame(function frame(now) {
  requestAnimationFrame(frame);
  if (room) play(room, Math.min(0.05, (now - last) / 1000));
  last = now;
});
void join();
