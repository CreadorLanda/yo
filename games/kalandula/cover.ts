// The picture of the card: the last stretch, friends on their way up, and the bell by the rainbow.
import { zwo } from '@zwosocial/games';
import { open } from '@zwosocial/world';
import { BELL } from './src/bell';
import { ledge, STRETCHES } from './src/ledges';
import { place, wayOf } from './src/way';
import gorge from './worlds/gorge.world.json';

const world = await open(gorge, { pieces: [BELL] });
document.head.append(Object.assign(document.createElement('style'), { textContent: '.zw{opacity:0!important}' }));
const SEED = 5;
wayOf(SEED).forEach(({ file, flip }, k) => world.lay(file, { slot: k, ...place(k), flip }));
const top = ledge(STRETCHES);
// The icon is the bell alone, with the falls behind it.
const icon = location.search.includes('icon');
const bell: [number, number, number] = icon ? [top[0] - 1.4, top[1], top[2] - 1] : [top[0] * 1.045, top[1], top[2] * 1.045];
world.add({ piece: BELL.id, at: bell, turn: icon ? 28 : (Math.atan2(-top[0], -top[2]) * 180) / Math.PI });
world.water(30);

const last = ledge(STRETCHES - 1);
const { turn } = place(STRETCHES - 1);
const [sx, sz] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)];
/** From the last ledge: so far along the way, up, and to the side of the falls. */
const from = (along: number, up: number, side: number): [number, number, number] => [last[0] + sx * along + sz * side, last[1] + up, last[2] + sz * along - sx * side];
const steps = world.all('via').filter((t) => t.id.startsWith(`${STRETCHES - 1}`));
const main = zwo.theme.main;
world.me.out();
/** On which stones they are, how they look, and what they are at. */
const friends = [
  { step: 0, look: { hair: 9, top: 1, skin: 5, main, other: '#F2F0EA' }, does: 'jump' },
  { step: 3, look: { hair: 5, top: 2, skin: 6, main: '#FFB90F', other: '#2B2740' }, does: 'cheer' },
  { step: 7, look: { hair: 16, top: 3, skin: 3, main: '#F2F0EA', other: main }, does: 'jump' },
] as const;
const all = friends.map(({ step, look }) => {
  const [x, y, z] = steps[step].at;
  return world.bot({ at: [x, y + 0.75, z], turn: turn + 14, look });
});
if (icon) world.camera.still([bell[0] + 2, bell[1] + 1.5, bell[2] + 3], [bell[0], bell[1] + 1.75, bell[2]]);
else world.camera.still(from(-3.4, 4.1, 0.6), from(8.5, 3.6, 1.5));
await world.wait(2.4);
friends.forEach(({ does }, k) => (does === 'jump' ? all[k].jump() : all[k].play('cheer')));
await world.wait(0.08);
document.documentElement.dataset.at = 'cover';
