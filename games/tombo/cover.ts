// The picture of the card: friends on the roofs, on their way to whoever looks, and the street behind them.
import { zwo } from '@zwosocial/games';
import { open } from '@zwosocial/world';
import { BELOW, earth, FROM, HIGH, ROOFS, THINGS } from './src/bairro';
import { dolls } from './src/dolls';
import { HOUSES, roof, SHOP, TALL, YARD } from './src/houses';
import { BLOCK, BRIDGE, LOOSE, MASTS, PASSED, PITCH, STREET, TANK } from './src/pieces';
import bairro from './worlds/bairro.world.json';

// A clock of its own, a sixtieth for each picture: however slow the computer is, they are caught in the same moment.
let now = 0;
performance.now = () => now;
const tick = () => {
  now += 1000 / 60;
  requestAnimationFrame(tick);
};
requestAnimationFrame(tick);

const pieces = [...Object.entries(ROOFS).map(([name, [wide, long, wall]]) => roof(name, wide, long, wall)), ...HOUSES, SHOP, TALL, YARD, LOOSE, PASSED, STREET, BRIDGE, BLOCK, PITCH, MASTS, TANK];
const world = await open({ ...bairro, land: { ...bairro.land, paint: earth(bairro.land.cells, bairro.land.side) }, things: THINGS }, { tumbles: true, pieces, cast: await dolls(), below: BELOW });
document.head.append(Object.assign(document.createElement('style'), { textContent: '.zw{opacity:0!important}' }));
world.me.out();
const icon = location.search.includes('icon');
const { main } = zwo.theme;
const y = HIGH + 1.1,
  z = FROM + 82.6;
/** How each of them looks, where they are, and what they are at. */
const friends = [
  { look: { hair: 5, top: 7, bottom: 0, skin: 2, shoes: 0, main: '#FFB90F', other: main }, at: [0.25, 0, 3.9], does: 'jump' },
  { look: { hair: 4, top: 0, bottom: 0, skin: 1, shoes: 1, main: '#17A398', other: '#F4EAD8' }, at: [-1.0, 0, 3.2], does: 'run' },
  { look: { hair: 9, top: 0, bottom: 4, skin: 3, shoes: 2, main: '#E84A5F', other: '#2A6FDB' }, at: [1.25, 0, 2.4], does: 'run' },
  { look: { hair: 13, top: 1, bottom: 0, skin: 1, shoes: 3, main: '#5B3DF5', other: '#FF7A59' }, at: [-0.35, 0, 1.0], does: 'run' },
  { look: { hair: 1, wear: 1, top: 5, bottom: 0, skin: 4, shoes: 4, main: '#F4EAD8', other: '#1F7A4D' }, at: [1.5, 0, 0.6], does: 'run' },
] as const;
const shown = icon ? friends.slice(0, 1) : friends;
const all = shown.map(({ look, at: [x, , dz] }, i) => world.bot({ id: `c${i}`, at: [icon ? 0 : x, y, z + (icon ? 2 : dz - 2.4)], turn: 0, look: { wear: 0, face: i % 3, ...look } }));
if (icon) world.camera.still([0.75, y + 1.4, z + 4.15], [0.0, y + 1.2, z + 2]);
else world.camera.still([-0.5, y + 0.95, z + 8.4], [0.25, y + 2.2, z]);
await world.wait(0.9);
if (!icon) {
  all.forEach((bot) => bot.steer(() => ({ x: 0, z: 1 })));
  await world.wait(0.22);
  shown.forEach(({ does }, k) => {
    if (does === 'jump') all[k].steer(() => ({ x: 0, z: 1, jump: true }));
    if (does === 'dive') all[k].dive();
    all[k].mood(does === 'run' ? 'happy' : 'shout');
  });
  await world.wait(0.27);
} else {
  all[0].mood('happy');
  await world.wait(0.3);
}
document.documentElement.dataset.at = 'cover';
