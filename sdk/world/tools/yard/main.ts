// A yard with one of everything, to try the part that decides with a finger, two tabs and a camera.
import { open } from '../../src/index.ts';
import { YARD } from './yard.ts';

const q = new URLSearchParams(location.search);
const file = q.has('largo') ? await fetch('largo.world.json').then((r) => r.json()) : YARD;
const world = await open(file, { together: true });
Object.assign(globalThis, { world });

world.on('take', 'moeda', (who) => who.say('+1'));
world.on('press', 'sino', (who, bell) => {
  bell.shake();
  world.sound('check', { at: bell });
  world.message({ pt: `${who.name} tocou o sino`, en: `${who.name} rang the bell` });
});
if (q.has('rounds')) {
  const race = world.rounds({ least: Number(q.get('rounds')) || 1, count: 3, lasts: 60 });
  race.on('start', () => race.gather());
  world.on('finish', (who) => race.arrive(who));
  race.on('end', (places) => world.podium(places));
}
if (!q.has('largo')) {
  const tia = world.bot({ name: 'Tia Zita', at: [-6, 0, 4], turn: 90, says: { pt: 'Queres um maruvo?', en: 'Some palm wine?' } });
  tia.on('press', (who) => tia.follow(who));
}
