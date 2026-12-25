import { zwo } from '@zwosocial/games';
import { River, type News, type Thing } from './river';
import { makeView } from './scene';
import { hush, note, wake } from './sound';

// The app says who is playing, in which colours and in which language. Everything comes after that.
await zwo.ready();
let view = makeView();

const say = zwo.pt
  ? {
      hint: 'Arrasta para os lados. Entre os paus vais mais depressa.',
      best: 'O teu mais longe até hoje',
      was: (n: number) => `O teu mais longe: ${n} m`,
      theirs: (who: string, n: number) => `${who} fez ${n} m`,
      over: (who: string, n: number) => `Passaste ${who}, que fez ${n} m`,
      again: 'Outra vez',
      send: 'Enviar',
      sent: 'Enviado',
    }
  : {
      hint: 'Drag sideways. Between the poles you go faster.',
      best: 'Your furthest so far',
      was: (n: number) => `Your furthest: ${n} m`,
      theirs: (who: string, n: number) => `${who} went ${n} m`,
      over: (who: string, n: number) => `You passed ${who}, who went ${n} m`,
      again: 'Again',
      send: 'Send',
      sent: 'Sent',
    };
const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const [points, hint, total, how] = ['points', 'hint', 'total', 'how'].map((id) => byId(id));
const [again, send] = [byId<HTMLButtonElement>('again'), byId<HTMLButtonElement>('send')];

let river: River;
let best = zwo.storage.get('best', 0);
// Somebody may have opened the game from a friend's card. What it says was written on another phone: look before using it.
const theirs = Number((zwo.start?.data as { metres?: number } | undefined)?.metres) || 0;
const friend = zwo.start?.from ?? (zwo.pt ? 'Alguém' : 'Somebody');
const metres = () => Math.floor(river.down);

function begin() {
  river = new River(hear);
  hint.textContent = theirs ? `${say.theirs(friend, theirs)}. ${say.hint}` : say.hint;
  document.body.className = 'wait';
}

let scraped = 0;
function hear(news: News, thing?: Thing) {
  if (news === 'gate') {
    // Each one in a row is a note higher.
    [0, 2, 4].forEach((step, i) => note(Math.min(8, river.chain) + step, 0.7, i * 0.06));
    zwo.haptic(river.chain > 2 ? 'firm' : 'light');
    for (let i = 0; i < 3; i++) view.ripple(thing!.x, thing!.down, 0.5 + i * 0.5);
  } else if (news === 'bank' && performance.now() > scraped) {
    scraped = performance.now() + 260;
    note(-4, 0.35);
    zwo.haptic('light');
  } else if (news === 'sank') void end();
}

async function end() {
  const mine = metres();
  const record = mine > best;
  [-1, -3, -5].forEach((step, i) => note(step, 0.8, i * 0.12));
  zwo.haptic(record ? 'win' : 'firm');
  total.textContent = `${mine} m`;
  how.textContent = theirs
    ? (mine > theirs ? say.over : say.theirs)(friend, theirs)
    : record
      ? say.best
      : best
        ? say.was(best)
        : say.hint;
  send.textContent = say.send;
  send.disabled = false;
  if (record) zwo.storage.set('best', (best = mine));
  // First the canoe is seen to turn over.
  setTimeout(() => (document.body.className = 'end'), 700);
  await zwo.leaderboard.submit({ score: mine });
}

again.textContent = say.again;
again.onclick = begin;
send.hidden = !zwo.can('share');
send.onclick = async () => {
  send.disabled = true;
  // The app shows the card first, and the person decides whether it goes.
  const sent = await zwo.share({ title: document.title, text: `${metres()} m`, data: { metres: metres() } });
  if (sent) send.textContent = say.sent;
  else send.disabled = false;
};

// One finger: how far it is from where it landed is how much the canoe turns. Or the arrows.
let from: number | null = null;
const keys = new Set<string>();
addEventListener('pointerdown', (e) => {
  wake();
  if (e.target instanceof HTMLButtonElement || river.over) return;
  from = e.clientX;
  river.begun = true;
  document.body.className = 'play';
});
addEventListener('pointermove', (e) => {
  if (from !== null) river.wish = Math.max(-1, Math.min(1, (e.clientX - from) / 70));
});
for (const end of ['pointerup', 'pointercancel', 'blur'])
  addEventListener(end, () => {
    from = null;
    river.wish = 0;
    keys.clear();
  });
addEventListener('pointerup', wake);
const steer = () => (river.wish = Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft')));
addEventListener('keydown', (e) => {
  if (!/^Arrow(Left|Right)$/.test(e.key) || river.over) return;
  keys.add(e.key);
  river.begun = true;
  document.body.className = 'play';
  steer();
});
addEventListener('keyup', (e) => keys.delete(e.key) && steer());

// Nobody is looking while a call rings, or while the app is behind another.
zwo.on('pause', hush);
zwo.on('resume', wake);
// The colours are in everything that was made, so another theme is another picture of the same river.
zwo.on('theme', () => {
  view.dispose();
  view = makeView();
});
addEventListener('resize', () => view.fit());

const STEP = 1 / 120;
let last = 0;
let owed = 0;
let time = 0;
function frame(now: number) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (zwo.paused) return;
  time += dt;
  // The river goes in small steps that are always the same: a slow phone plays the same game as a fast one.
  for (owed += dt; owed > STEP; owed -= STEP) river.step(STEP);
  if (river.begun && !river.over) points.textContent = String(metres());
  view.draw(river, time, dt);
}
begin();
river!.step(STEP);
view.draw(river!, 0, STEP);
zwo.painted(view.gl);
requestAnimationFrame((now) => {
  last = now;
  frame(now);
});
