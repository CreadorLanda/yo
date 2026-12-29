// The game that tests/browser.mjs opens in Chrome: a small world with one of each thing that needs a real page.
import { zwo } from '@zwosocial/games';
import { open } from '../../src/index.ts';

type Told = [string, ...unknown[]];
const told: Told[] = [];
const begin = async () => {
  const world = await open(
    {
      format: 'zwo.world',
      version: 1,
      name: 'Prova',
      land: { side: 60, cells: 16 },
      starts: [{ at: [0, 0, 0], turn: 180 }, { at: [1.5, 0, 0], turn: 180 }],
      things: [
        { id: 'moeda', piece: 'coin', at: [0, 1, -5], name: 'moeda' },
        { id: 'banco', piece: 'bench', at: [-3, 0, 0], turn: 90 },
        { id: 'sino', piece: 'my.torre', at: [6, 0, -6], does: { press: { words: { pt: 'Tocar', en: 'Ring' } } } },
        { id: 'arvore', piece: 'tree.mango', at: [-8, 0, -10] },
        { id: 'fogo', piece: 'fire.camp', at: [5, 0, 5], does: { sound: { file: 'nota.wav', near: 14 } } },
      ],
    },
    { together: true, turns: true },
  );
  world.on('take', (who) => told.push(['take', who.name]));
  world.on('press', (who) => told.push(['press', who.name]));
  return world;
};
const world = await begin();
await world.model('torre.glb', { high: 3 });
await world.model('caixa.glb', { high: 1, kilos: 8, touch: 'box' });
world.add({ id: 'caixa', piece: 'my.caixa', at: [-3, 0, -5] });
Object.assign(globalThis, { world, zwo, told, begin });
