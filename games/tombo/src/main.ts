import { zwo } from '@zwosocial/games';
import { open, type Bot, type Person } from '@zwosocial/world';
import bairro from '../worlds/bairro.world.json';
import { BELOW, earth, END, HIGH, ROOFS, THINGS } from './bairro';
import { dolls } from './dolls';
import { LOOSE, roof, STREET, TANK } from './pieces';
import { drives } from './runner';

declare const DEV: boolean;
const page = typeof document !== 'undefined';
const cast = page ? await dolls() : undefined;
const pieces = [...Object.entries(ROOFS).map(([name, [wide, long, wall]]) => roof(name, wide, long, wall)), LOOSE, STREET, TANK];
const world = await open({ ...bairro, land: { ...bairro.land, paint: earth(bairro.land.cells) }, things: THINGS }, { together: true, tumbles: true, pieces, cast, below: BELOW });
const { me } = world;
world.camera.follow({ far: 6.8, high: 2.3 });

/** Who is ahead is seen first, and the race ends before the last one is bored. */
const LASTS = 150;
const race = world.rounds({ wins: { who: 'first' }, round: { lasts: LASTS, count: 3, least: 1, rest: 8 }, podium: {} });

world.button({ words: { pt: 'Mergulhar', en: 'Dive' }, icon: 'dive', key: 'KeyF', wait: 0.9 }, (who) => who.dive());

// ---- the others, where there are no friends to take their places
const NAMES = ['Zeca', 'Nzinga', 'Tchissola', 'Beto', 'Wime', 'Kiala', 'Luena'];
const bots: Bot[] = [];
const luck = (seed: number) => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0), seed / 4294967296);
/** Whoever plays often meets better ones. */
const level = Math.min(1, zwo.storage.get('races', 0) / 12);
if (world.people.every((p) => p.isMe))
  NAMES.forEach((name, i) => {
    const bot = world.bot({ name, at: [(i % 4) * 1.7 - 2.6, HIGH, i < 4 ? -0.6 : -2.6], turn: 0, plays: true });
    const r = luck(i * 7919 + Math.floor(Math.random() * 1e9));
    drives(bot, Math.min(1, 0.15 + 0.55 * (i / (NAMES.length - 1)) + 0.4 * level), r, () => world.time, () => race.state === 'playing' && !race.places.includes(bot));
    bots.push(bot);
  });
world.on('join', (who) => {
  if (who.isMe || who.isBot) return;
  for (const bot of bots.splice(0)) bot.leave();
});

// ---- which place one is in, large and in a corner
const place = page ? document.body.appendChild(Object.assign(document.createElement('p'), { id: 'place' })) : null;
if (place) {
  document.head.append(
    Object.assign(document.createElement('style'), {
      textContent:
        '#place{position:fixed;left:calc(max(18px,var(--zwo-left,0px) + 16px));top:calc(var(--zwo-top,0px) + 58px);margin:0;font:800 44px/1 system-ui,Roboto,sans-serif;letter-spacing:-.04em;color:#fff;text-shadow:0 2px 0 rgb(0 0 0/.18),0 3px 16px rgb(0 0 0/.35);pointer-events:none;transition:opacity .3s;font-variant-numeric:tabular-nums}#place small{font-size:.48em;font-weight:700;opacity:.85}',
    }),
  );
}
const ahead = (who: Person) => (race.places.includes(who) ? 1e4 - race.places.indexOf(who) : who.at[2]);
let shown = '';
world.on('frame', () => {
  if (!place) return;
  const running = [...world.people, ...bots].filter((p) => !p.isOut);
  const nth = running.filter((p) => p !== me && ahead(p) > ahead(me)).length + 1;
  const is = race.state === 'playing' && !me.isOut ? `${nth} ${running.length}` : '';
  if (is === shown) return;
  shown = is;
  place.style.opacity = is ? '1' : '0';
  if (is) place.innerHTML = `${nth}<small>/${running.length}</small>`;
});

world.on('finish', (who) => {
  if (!who.isMe) return;
  zwo.haptic('win');
  who.play('cheer');
  // With nobody but these to wait for, the podium does not wait long.
  if (bots.length) world.after(7, () => race.state === 'playing' && race.places.includes(me) && race.end());
});
race.on('end', () => {
  zwo.storage.set('races', zwo.storage.get('races', 0) + 1);
});
if (DEV) Object.assign(globalThis, { tombo: { world, race, bots, END } });
