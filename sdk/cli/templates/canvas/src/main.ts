import { zwo } from '@zwosocial/games';
import { draw } from './draw';
import { hush, note, wake } from './sound';
import { World } from './world';

// The app says who is playing, in which colours and in which language. Everything comes after that.
await zwo.ready();

const say = zwo.pt
  ? {
      hint: 'Larga para voar. Segura para te agarrares.',
      best: 'O teu melhor até hoje',
      was: (n: number) => `O teu melhor: ${n}`,
      theirs: (who: string, n: number) => `${who} fez ${n}`,
      over: (who: string, n: number) => `Passaste ${who}, que fez ${n}`,
      points: (n: number) => `${n} pontos`,
      again: 'Outra vez',
      send: 'Enviar',
      sent: 'Enviado',
    }
  : {
      hint: 'Let go to fly. Hold to catch a kite.',
      best: 'Your best so far',
      was: (n: number) => `Your best: ${n}`,
      theirs: (who: string, n: number) => `${who} got ${n}`,
      over: (who: string, n: number) => `You beat ${who}, who got ${n}`,
      points: (n: number) => `${n} points`,
      again: 'Again',
      send: 'Send',
      sent: 'Sent',
    };
const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const [points, hint, total, how] = ['points', 'hint', 'total', 'how'].map((id) => byId(id));
const [again, send] = [byId<HTMLButtonElement>('again'), byId<HTMLButtonElement>('send')];

let world: World;
let best = zwo.storage.get('best', 0);
/** Where the child went, for the line on the card. */
let way: { x: number; y: number }[] = [];

// Somebody may have opened the game from a friend's card. What it says was written on another phone: look before using it.
const theirs = Number((zwo.start?.data as { points?: number } | undefined)?.points) || 0;
const friend = zwo.start?.from ?? (zwo.pt ? 'Alguém' : 'Somebody');

function begin() {
  world = new World(hear);
  way = [];
  points.textContent = '0';
  hint.textContent = theirs ? `${say.theirs(friend, theirs)}. ${say.hint}` : say.hint;
  document.body.className = 'wait';
}

function hear(news: 'passed' | 'caught' | 'fell') {
  if (news === 'passed') {
    note(world.points % 10, 0.8);
    if (world.streak > 1) zwo.haptic('firm');
    points.textContent = String(world.points);
  } else if (news === 'caught') {
    note(-3, 0.5);
    zwo.haptic('light');
  } else void end();
}

async function end() {
  const mine = world.points;
  const record = mine > best;
  note(-5);
  zwo.haptic(record ? 'win' : 'firm');
  total.textContent = String(mine);
  how.textContent = theirs
    ? (mine > theirs ? say.over : say.theirs)(friend, theirs)
    : record
      ? say.best
      : best
        ? say.was(best)
        : say.hint;
  send.textContent = say.send;
  send.disabled = false;
  document.body.className = 'end';
  if (record) zwo.storage.set('best', (best = mine));
  await zwo.leaderboard.submit({ score: mine });
}

again.textContent = say.again;
again.onclick = begin;
send.hidden = !zwo.can('share');
send.onclick = async () => {
  send.disabled = true;
  // The app shows the card first, and the person decides whether it goes.
  const sent = await zwo.share({
    title: document.title,
    text: say.points(world.points),
    line: line(),
    data: { points: world.points },
  });
  if (sent) send.textContent = say.sent;
  else send.disabled = false;
};
/** The end of the flight as one line over the cover, in thousandths across and down. */
function line(): [number, number][] {
  const last = way.slice(-50);
  const wide = last[last.length - 1].x - last[0].x;
  return last.map(({ x, y }) => [
    Math.round(100 + ((x - last[0].x) / wide) * 800),
    Math.round(400 + Math.min(600, Math.max(0, y)) * 0.6),
  ]);
}

// One finger, wherever it lands. Or the space bar.
const plays = (e: Event) => !world.over && !(e.target instanceof HTMLButtonElement);
function press(e: Event) {
  wake();
  if (plays(e)) world.hold();
}
function lift(e: Event) {
  wake();
  if (!plays(e)) return;
  document.body.className = 'play';
  world.release();
}
addEventListener('pointerdown', press);
addEventListener('pointerup', lift);
addEventListener('keydown', (e) => e.key === ' ' && !e.repeat && press(e));
addEventListener('keyup', (e) => e.key === ' ' && lift(e));

// Nobody is looking while a call rings, or while the app is behind another.
zwo.on('pause', hush);
zwo.on('resume', wake);

const STEP = 1 / 240;
let last = 0;
let owed = 0;
function frame(now: number) {
  requestAnimationFrame(frame);
  // The world goes in small steps that are always the same: a slow phone plays the same game as a fast one.
  if (!zwo.paused) owed += Math.min(0.1, (now - last) / 1000);
  last = now;
  for (; owed > STEP; owed -= STEP) world.step(STEP);
  if (world.begun && world.child.x > (way[way.length - 1]?.x ?? 0) + 40) way.push({ ...world.child });
  draw(world);
  // There is a picture, and the app can take its cover away. Only the first time counts.
  zwo.painted();
}
begin();
requestAnimationFrame(frame);
