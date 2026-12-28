import { zwo } from '@zwosocial/games';
import { open, type Laid, type Person, type Stop } from '@zwosocial/world';
import gorge from '../worlds/gorge.world.json';
import { BELL } from './bell';
import { COSTS, LASTS, ledge, LEDGE, lowest, river, STRETCHES } from './ledges';
import { Line } from './line';
import { hear, ring } from './sound';
import { ledgeAt, place, wayOf } from './way';

const world = await open(gorge, { together: true, hands: true, pieces: [BELL] });
const race = world.rounds({ least: 1, count: 3, lasts: LASTS, rest: 6 });
// In a test there is no page to draw on.
const line = typeof document === 'undefined' ? null : new Line(world);
const { me } = world;
const alone = () => world.people.length < 2;

// ---- the way up

/**
 * Alone it is the same all day, so that one runs beside the best one of before, or it is the one on the card that a friend
 * sent. With friends it is another one each time.
 */
const sent = (zwo.start?.data as { way?: unknown } | undefined)?.way;
const day = Math.floor(Date.now() / 864e5);
const today = typeof sent === 'number' ? sent : day;
const newWay = () => (alone() ? today : 1 + Math.floor(Math.random() * 2 ** 31));
const laid: Laid[] = [];
let way = 0;
function lay(seed: unknown) {
  if (typeof seed !== 'number' || seed === way) return;
  way = seed;
  wayOf(seed).forEach(({ file, flip }, k) => (laid[k] = world.lay(file, { slot: k, ...place(k), flip })));
}
world.on('value', 'way', lay);
if (world.isHost && !world.get('way')) world.set('way', newWay());
lay(world.get('way'));

const [bx, by, bz] = ledge(STRETCHES);
const bell = world.add({ piece: BELL.id, name: 'sino', at: [bx * 1.045, by, bz * 1.045], turn: (Math.atan2(-bx, -bz) * 180) / Math.PI });

const clock = (ms: number) => `${Math.floor(ms / 60000)}:${((ms % 60000) / 1000).toFixed(1).padStart(4, '0')}`;
/** What there is to tell friends: the last time that this person got up, and by which way. */
let shared = { ms: 0, way: 0 };
/** A friend who opens the card climbs the same way. */
const tell = world.button({ words: { pt: 'Partilhar', en: 'Share' }, icon: 'heart', key: 'KeyP' }, () => {
  const time = clock(shared.ms);
  zwo.share({ title: 'Kalandula', text: zwo.pt ? `Cheguei ao sino em ${time}. Quem sobe mais depressa?` : `I got to the bell in ${time}. Can you be faster?`, data: { way: shared.way } }).catch(() => {});
});
tell.show(false);

/** The eye turns to where the way goes on, or to the bell. */
const ahead = (k: number) => k >= 0 && world.camera.look(k < STRETCHES ? ledge(k + 1) : 'sino');

// ---- the round

const seconds = () => (race.state === 'playing' ? LASTS - race.left : 0);
let run: { stop(): string } | null = null;
let ghost: Stop = () => {};
type Best = { way: number; ms: number; run: string };
/** The way of the day has a place of its own, and what a friend sent, or a night with friends, does not take it. */
const kept = () => (way === day ? 'best' : 'other');

// Back at the start while it counts, where everybody waits for the end of it.
race.on('count', () => race.gather());
race.on('start', () => world.set('playing', race.number));
/** Alone, one tells friends for as long as one stands there. With friends, until the next round. */
let still = false;
/** What is of each person, when a round begins for them. */
function begins() {
  me.set('swept', false);
  still = alone() && still;
  if (!still) tell.show(false);
  ahead(0);
  me.set('ledge', 0);
  me.set('ms', 0);
  me.set('late', 0);
  ghost();
  run?.stop();
  run = null;
  if (!alone()) return;
  run = world.record();
  const best = zwo.storage.get<Best | null>(kept(), null);
  if (best?.way === way) ghost = world.ghost(best.run);
}
// Every phone hears this, and does what is its own.
world.on('value', 'playing', begins);
if (race.state === 'playing') {
  // While nobody is past the first torch, whoever comes just plays. After that they see it as a bird does, until the next one.
  if (world.people.every((p) => p.isMe || p.get('ledge') < 1)) begins();
  else {
    me.out();
    world.camera.follow({ far: 16, high: 7 });
    world.message({ pt: 'Entra na próxima ronda', en: 'You are in the next round' }, { to: me, seconds: 5 });
  }
}
world.on('back', (who) => who.isMe && world.camera.follow());

function arrives(who: Person) {
  if (race.state !== 'playing' || race.places.includes(who)) return;
  const late = Number(who.get('late') ?? 0);
  const ms = Math.round((seconds() + late) * 1000);
  // The places go by it too: who was first there may have been carried half of the way.
  race.arrive(who, late);
  who.set('ms', ms);
  shared = { ms, way };
  world.add('rung');
  zwo.haptic('win');
  if (zwo.can('leaderboard')) zwo.leaderboard.submit({ board: 'up', score: ms }).catch(() => {});
  const text = run?.stop();
  run = null;
  const best = zwo.storage.get<Best | null>(kept(), null);
  if (text && (best?.way !== way || ms < best.ms)) zwo.storage.set(kept(), { way, ms, run: text } satisfies Best);
}
world.on('press', 'sino', () => world.add('rung'));
world.on('value', 'rung', () => {
  ring();
  bell.shake();
});
world.on('help', (who) => who.say({ pt: 'Aqui está a mão', en: 'Give me your hand' }));

race.on('end', (places) => {
  if (!alone() && places.length === world.people.filter((p) => !p.isOut).length) world.add('together');
  world.set('over', race.number);
  world.after(5, () => world.set('way', newWay()));
});
// At the end the river takes everybody else up there too, and they are together by the rainbow.
world.on('value', 'over', () => {
  // Whoever was off the network hears of a round that is over when the next one goes on already.
  if (race.state !== 'over' || world.get('over') !== race.number) return;
  const [first] = race.places;
  const [up, all] = [race.places.includes(me), world.people.every((p) => p.isOut || race.places.includes(p))];
  const words = up && all && !alone() ? { pt: 'Subimos todos', en: 'We all got up' } : up ? { pt: 'Chegou lá acima', en: 'You got up there' } : first ? { pt: `${first.name} chegou lá acima`, en: `${first.name} got up there` } : { pt: 'O rio ganhou desta vez', en: 'The river won this time' };
  world.title(words, { small: race.places.map((p) => `${alone() ? '' : `${p.name} `}${clock(p.get('ms'))}`).join('  ·  '), seconds: 5, to: me });
  if (me.isOut) return;
  still = up && zwo.can('share');
  tell.show(still);
  if (!up) me.carry([bx * 0.99 + (Math.random() - 0.5) * 2, by, bz * 0.99 + (Math.random() - 0.5) * 2], 2, 3);
  world.after(2.2, () => me.play(up ? 'cheer' : 'dance'));
});
world.on('value', 'together', () => {
  if (me.isOut) return;
  const nights = zwo.storage.get('nights', 0) + 1;
  zwo.storage.set('nights', nights);
  if (zwo.can('leaderboard')) zwo.leaderboard.submit({ board: 'nights', score: nights }).catch(() => {});
});

// ---- the river

let empty = -1;
world.each(0.5, () => {
  if (race.state === 'playing') {
    world.water(river(seconds() + 0.5), 0.5);
    // Nobody is on their way any more, by foot or by the river: no need to wait for the end.
    if (seconds() > 5 && world.people.every((p) => p.isOut || p.get('ms') || p.get('swept'))) race.end();
  }
  // It runs out once, and is gone before anybody stands at the start again.
  if (race.state === 'over' && empty !== race.number) {
    empty = race.number;
    world.water(-1, 3);
  }
});
let wet = 0;
world.on('frame', (dt) => {
  const water = world.water() ?? -1;
  line?.draw(water, race.places);
  const [x, y, z] = me.at;
  const falls = Math.max(0, 1 - Math.hypot(x, z + 46) / 60);
  hear(world.audio, race.state === 'playing' && !me.isOut ? Math.max(0, 1 - (y - water) / 16) : 0, falls);
  world.camera.wet((falls - 0.45) * 1.4);
  if (me.isOut) return;
  if (still && race.state === 'playing' && !['stand', 'out'].includes(me.state)) {
    still = false;
    tell.show(false);
  }

  const on = ledgeAt(me.at);
  // To be beside the bell is enough: there may be friends all around it.
  if (on === STRETCHES && !me.get('ms') && !me.get('swept') && Math.hypot(x - bell.at[0], z - bell.at[2]) < 2.4) arrives(me);
  if (on > me.get('ledge')) {
    me.set('ledge', on);
    world.sound('check');
    world.puff('ring', me.at, { color: 'main' });
    ahead(on);
    if (on % 2) world.puff('birds', [x * 0.8, y + 1, z * 0.8]);
  }
  // Nobody is out: the river throws them back to the last torch that still burns, soaked and laughing.
  wet = me.state === 'swim' && race.state === 'playing' ? wet + dt : 0;
  if (wet < 0.3) return;
  wet = 0;
  const been = Number(me.get('ledge') ?? 0);
  const to = me.get('ms') ? STRETCHES : Math.max(been, lowest(water));
  // With no torch left below the top they are up there with the others, but it was the river that did it.
  if (to === STRETCHES && !me.get('ms') && !me.get('swept')) {
    me.set('swept', true);
    world.message({ pt: 'O rio deu uma ajuda', en: 'The river carried you up' }, { to: me });
  } else if (to > been && !me.get('ms') && !me.get('swept')) {
    // Their own torch is under water, so they go on from the next one. It was not climbed: it costs them, and nobody cheers.
    const cost = (to - been) * COSTS;
    me.add('late', cost);
    me.set('ledge', to);
    world.message({ pt: `A última tocha ficou debaixo de água. O rio levou à seguinte: +${cost} s`, en: `The last torch is under water. The river carried you to the next one: +${cost} s` }, { to: me, seconds: 4 });
  }
  const [lx, ly, lz] = ledge(to);
  world.puff('splash', me.at, { much: 3 });
  world.sound('splash', { at: me.at });
  me.mood('wow');
  me.carry([lx + (Math.random() - 0.5) * LEDGE, ly, lz + (Math.random() - 0.5) * LEDGE], 1.5, 4);
  world.after(1.6, () => {
    ahead(ledgeAt(me.at));
    me.play('laugh');
    world.puff('splash', me.at, { much: 0.7 });
  });
});
