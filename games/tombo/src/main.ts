import { zwo } from '@zwosocial/games';
import { open, type Bot, type Person } from '@zwosocial/world';
import bairro from '../worlds/bairro.world.json';
import { ARENA, BELOW, earth, END, FROM, HIGH, LOST, ROOFS, THINGS, WAITS } from './bairro';
import { dolls } from './dolls';
import { HOUSES, roof, SHOP, TALL, YARD } from './houses';
import { BLOCK, BRIDGE, LOOSE, MASTS, PASSED, PITCH, STREET, TANK } from './pieces';
import { plays } from './runner';
import { clank, creak, hear } from './sound';

declare const DEV: boolean;
const page = typeof document !== 'undefined';
const cast = page ? await dolls() : undefined;
const pieces = [...Object.entries(ROOFS).map(([name, [wide, long, wall]]) => roof(name, wide, long, wall)), ...HOUSES, SHOP, TALL, YARD, LOOSE, PASSED, STREET, BRIDGE, BLOCK, PITCH, MASTS, TANK];
const world = await open({ ...bairro, land: { ...bairro.land, paint: earth(bairro.land.cells, bairro.land.side) }, things: THINGS }, { together: true, tumbles: true, turns: true, pieces, cast, below: BELOW });
const { me } = world;
world.camera.follow({ far: 6.8, high: 2.3 });

/**
 * A match: eight run over the roofs, the fastest go on, and in the final the last one who is still on the tin has won. One phone
 * says what comes next, and it is a value of the world, so that whoever comes later knows it too.
 */
const SEATS = 8;
const LASTS = 110;
const race = world.rounds({ least: 1, count: 3, lasts: LASTS, rest: 7, keeps: true });
type Stage = 'race' | 'final';
/** Whatever a phone may have written there, it is one of the two. */
const stage = (): Stage => (world.get<string>('stage', 'race') === 'final' ? 'final' : 'race');
const goes = () => Math.max(1, Math.min(SEATS, Math.round(Number(world.get('goes', 5))) || 5));
/** Whoever only watches runs with nobody and falls from nowhere. */
const watches = () => !!world.room?.me.watching;
/** So many of so many go on: more than half of them, and never all. */
const goOn = (n: number) => Math.max(1, Math.min(n - 1, Math.max(2, Math.ceil(n * 0.6))));

world.button({ words: { pt: 'Mergulhar', en: 'Dive' }, icon: 'dive', key: 'KeyF', wait: 0.9 }, (who) => who.dive());

// ---- the others, in the places that no friend has taken

const NAMES = ['Zeca', 'Nzinga', 'Tchissola', 'Beto', 'Wime', 'Kiala', 'Luena'];
const bots: Bot[] = [];
const luck = (seed: number) => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0), seed / 4294967296);
/** Whoever plays often meets better ones. */
const level = Math.min(1, zwo.storage.get('races', 0) / 10);
/** As many as were said to be, on every phone the same ones. */
function fill() {
  const many = Math.max(0, Math.min(SEATS - 1, world.get('seats', 0)));
  while (bots.length > many) bots.pop()!.leave();
  while (bots.length < many) {
    const i = bots.length,
      bot = world.bot({ id: NAMES[i], name: NAMES[i], at: [(i % 4) * 1.7 - 2.6, HIGH, FROM + (i < 4 ? -0.6 : -2.6)], turn: 0, plays: true });
    const skill = Math.min(1, 0.5 + 0.35 * (((i * 3) % NAMES.length) / (NAMES.length - 1)) + 0.25 * level);
    plays(bot, world, skill, luck(i * 7919 + Math.floor(Math.random() * 1e9)), () => (race.state !== 'playing' || bot.isOut || race.places.includes(bot) ? 'nothing' : stage()));
    bots.push(bot);
  }
}
world.on('value', 'seats', fill);
fill();
const everybody = (): Person[] => [...world.people, ...bots];
const playing = () => everybody().filter((p) => !p.isOut);

// ---- what one phone says for all

race.on('count', () => {
  if (stage() === 'race') {
    // Each match has a number of its own, by which a phone knows whether it was there when it began.
    world.set('match', 1 + Math.floor(Math.random() * 1e9));
    world.set('seats', SEATS - world.people.length);
    fill();
    for (const who of everybody()) {
      who.set('went', 0);
      if (who.isOut) who.back();
    }
    race.gather();
    return;
  }
  WAITS.forEach((_, k) => world.find(`espera${k}`)?.show());
  for (const sheet of world.all('my.chapa')) if (!sheet.there) sheet.show();
  playing().forEach(waits);
});
/** Each finalist on a place of their own, over the tin. */
function waits(who: Person, k: number) {
  const [x, y, z] = WAITS[(k * 3) % SEATS];
  who.put([x, y + 0.1, z], (Math.atan2(ARENA.at[0] - x, ARENA.at[2] - z) * 180) / Math.PI);
}
race.on('start', () => {
  world.set('goes', goOn(playing().length));
  if (stage() === 'final') WAITS.forEach((_, k) => world.find(`espera${k}`)?.hide());
});
/** How many people there were in the last picture. Every phone knows it: the one that decides may be another in a moment. */
let friends = world.people.length;
function comes() {
  const many = world.people.length;
  if (many === friends) return;
  const alone = friends === 1 && many > 1;
  friends = many;
  // One was trying it alone, and somebody is here now: it begins again, for both.
  if (!alone || !world.isHost || race.state === 'waiting' || (race.state === 'counting' && stage() === 'race')) return;
  world.set('stage', 'race');
  race.again();
}
/** Since when enough have arrived. News of somebody who was as fast may still be on its way. */
let full = 0;
world.each(0.1, () => {
  const now = race.state;
  // Until it has begun, a friend who comes takes the place of one who plays by themselves.
  if (now === 'counting' && stage() === 'race' && world.get('seats', 0) !== SEATS - world.people.length) world.set('seats', SEATS - world.people.length);
  // What the phone that decided was about to do when it left, the next one does.
  if (stage() === 'final' && now === 'counting' && race.left < 2.2 && race.left > 0.3)
    playing().forEach((who, k) => Math.hypot(who.at[0] - ARENA.at[0], who.at[2] - ARENA.at[2]) > 16 && !who.away && waits(who, k));
  if (stage() === 'final' && now === 'playing') WAITS.forEach((_, k) => world.find(`espera${k}`)?.there && world.find(`espera${k}`)!.hide());
  if (now !== 'playing' || stage() !== 'race' || race.places.length < goes()) return void (full = 0);
  full ||= world.time;
  if (world.time - full >= (world.room ? 0.4 : 0)) race.end(race.places);
});
/** Nobody runs round for ever: after a while the tin falls by itself, from the edge to the middle, and faster and faster. */
const HOLDS = 18;
let owed = 0;
world.each(0.2, () => {
  const long = LASTS - race.left;
  if (stage() !== 'final' || race.state !== 'playing' || long < HOLDS) return void (owed = 0);
  owed += 0.2 * Math.min(14, 2 + (long - HOLDS) * 0.6);
  if (owed < 1) return;
  const far = (t: { at: readonly number[] }) => Math.hypot(t.at[0] - ARENA.at[0], t.at[2] - ARENA.at[2]);
  const left = world.all('my.chapa').filter((t) => t.there && t.id.startsWith('folha')).sort((a, b) => far(b) - far(a));
  for (; owed >= 1; owed--) {
    // One of those that are furthest out, on any floor.
    const [sheet] = left.splice(Math.floor(Math.random() * Math.min(12, left.length)), 1);
    if (!sheet) return;
    sheet.shake();
    world.after(0.7, () => race.state === 'playing' && stage() === 'final' && sheet.hide());
  }
});
/** How far somebody is, for those who had no time to arrive. */
const far = (who: Person) => (race.places.includes(who) ? 1e4 - race.places.indexOf(who) : who.at[2]);
race.on('end', (places) => {
  if (stage() === 'race') {
    const rest = playing().filter((p) => !places.includes(p)).sort((a, b) => b.at[2] - a.at[2]);
    const on = [...places, ...rest].slice(0, goes());
    for (const who of playing()) if (!on.includes(who)) who.out();
    world.set('on', { n: race.number, ids: on.map((p) => p.id) });
    world.set('stage', 'final');
    return;
  }
  const all = everybody();
  const fell = all.filter((p) => !places.includes(p) && p.get('went') > 0).sort((a, b) => b.get('went') - a.get('went'));
  // The one who is still up there has won. If the time was up with several, as when a phone slept, nobody has.
  const order = places.length > 1 ? [] : [...places, ...fell];
  for (const who of all) if (who.isOut) who.back();
  world.set('won', { n: race.number, id: order[0]?.id ?? '', name: order[0]?.name ?? '' });
  world.set('stage', 'race');
  // First they are back, on their own phones, and then they go up.
  if (order.length) world.after(0.6, () => race.state === 'over' && world.podium(order, 6));
});

// ---- what each phone does for whoever plays there

world.on('finish', (who) => {
  if (stage() !== 'race' || race.state !== 'playing') return;
  race.arrive(who);
  if (who.isMe) zwo.haptic('win');
  who.play('cheer');
});
/** Whoever fell from the last floor is out: each phone says it of those that it moves. */
function falls(who: Person) {
  if (who.isOut || who.at[1] > LOST) return;
  who.set('went', Math.round(world.time * 100) / 100);
  who.out();
  if (who.isMe) world.title({ pt: 'Caiu', en: 'You fell' }, { small: playing().length > 1 ? { pt: `Ficou em ${playing().length + 1}.º`, en: `You were number ${playing().length + 1}` } : undefined, to: me, seconds: 3 });
}
world.on('bump', (_who, other) => world.puff('ring', other.at, { color: 'sun' }));
world.on('value', 'on', (v) => {
  const it = v as { n: number; ids: string[] } | undefined;
  if (watches() || !it || !Array.isArray(it.ids) || it.n !== race.number || race.state !== 'over') return;
  const yes = it.ids.includes(me.id);
  world.title(yes ? { pt: 'Passou à final', en: 'You are in the final' } : { pt: 'Eliminado', en: 'You are out' }, { small: yes ? { pt: 'Fica quem não cair', en: 'Do not fall' } : { pt: 'Veja quem ganha', en: 'See who wins' }, to: me, seconds: 4 });
  world.sound(yes ? 'win' : 'lose');
});
world.on('value', 'won', (v) => {
  const it = v as { n: number; id: string; name: string } | undefined;
  if (!it || it.n !== race.number || race.state !== 'over') return;
  const mine = it.id === me.id && !watches();
  if (!it.id) return world.title({ pt: 'Acabou o tempo', en: 'Time is up' }, { small: { pt: 'Ninguém ganhou', en: 'Nobody won' }, to: me, seconds: 5 });
  world.title(mine ? { pt: 'Vitória', en: 'You won' } : { pt: `${it.name} ganhou`, en: `${it.name} won` }, { to: me, seconds: 5 });
  if (watches()) return;
  zwo.storage.set('races', zwo.storage.get('races', 0) + 1);
  if (!mine) return;
  const wins = zwo.storage.get('wins', 0) + 1;
  zwo.storage.set('wins', wins);
  if (zwo.can('leaderboard')) zwo.leaderboard.submit({ board: 'wins', score: wins }).catch(() => {});
});
// Whoever comes in the middle sees it to the end, unless it has hardly begun. Their room may be there only a moment after the world is.
let match = 0;
function late() {
  const it = world.get('match', 0),
    now = race.state;
  if (!it || it === match || now === 'waiting') return;
  if (stage() === 'race') {
    // Between two matches there is nothing to be late for.
    if (now === 'over') return;
    if (now === 'counting' || race.left > LASTS - 6) {
      match = it;
      // They were watching the one before, and the phone that decides may not have known it yet.
      if (me.isOut) me.back();
      return;
    }
  }
  match = it;
  if (me.isOut) return;
  me.out();
  world.message({ pt: 'Entra na próxima partida', en: 'You are in the next match' }, { to: me, seconds: 5 });
}

// ---- large and in a corner: which place one is in, or how many are left

const place = page ? document.body.appendChild(Object.assign(document.createElement('p'), { id: 'place' })) : null;
if (place) {
  document.head.append(
    Object.assign(document.createElement('style'), {
      textContent:
        '#place{position:fixed;left:calc(max(18px,var(--zwo-left,0px) + 16px));top:calc(var(--zwo-top,0px) + 58px);margin:0;font:800 44px/1 system-ui,Roboto,sans-serif;letter-spacing:-.04em;color:#fff;text-shadow:0 2px 0 rgb(0 0 0/.18),0 3px 16px rgb(0 0 0/.35);pointer-events:none;transition:opacity .3s;font-variant-numeric:tabular-nums}#place small{font-size:.48em;font-weight:700;opacity:.9}#place b{display:block;margin-top:6px;font-size:15px;letter-spacing:0;font-weight:700}#place.no b{color:#ffd1c4}',
    }),
  );
}
world.on('land', (who, thing) => who.isMe && thing?.piece.startsWith('my.') && clank(0.6));
world.on('touch', 'my.chapa', (who, sheet) => {
  if (!who.isMe) return;
  clank(0.15);
  if (sheet.id.startsWith('folha')) creak();
});
let shown = '';
let told = 0;
world.on('frame', () => {
  const now = race.state,
    final = stage() === 'final';
  comes();
  if (!watches()) late();
  hear(world.audio, now === 'playing' ? stage() : 'wait', true);
  if (now === 'playing' && final) {
    if (!watches()) falls(me);
    if (world.isHost) bots.forEach(falls);
  }
  if (now === 'counting' && told !== race.number) {
    told = race.number;
    const n = goOn(final ? playing().length : SEATS);
    world.message(final ? { pt: 'Final: ganha o último de pé', en: 'Final: the last one standing wins' } : { pt: `Passam os ${n} primeiros`, en: `The first ${n} go on` }, { to: me, seconds: 4 });
  }
  if (!place) return;
  const all = playing(),
    nth = all.filter((p) => p !== me && far(p) > far(me)).length + 1,
    first = goes();
  const is = now !== 'playing' ? '' : final ? `f${all.length}` : me.isOut ? '' : `${nth} ${all.length} ${first}`;
  if (is === shown) return;
  shown = is;
  place.style.opacity = is ? '1' : '0';
  if (!is) return;
  const pt = zwo.pt;
  place.innerHTML = final ? `${all.length}<b>${pt ? 'de pé' : 'standing'}</b>` : `${nth}<small>/${all.length}</small><b>${pt ? `Passam ${first}` : `${first} go on`}</b>`;
  place.classList.toggle('no', !final && nth > first);
});

if (DEV) ((globalThis as unknown as { tombo: unknown[] }).tombo ??= []).push({ world, race, bots, END, stage });
