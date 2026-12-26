/** One of everything that a world can do, on a square of ground with a pond, a hill and the sea around it. */
const cells = 64;
const side = 96;
const n = cells + 1;
const heights = new Int16Array(n * n);
const paint = new Uint8Array(n * n);
const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
for (let j = 0; j < n; j++)
  for (let i = 0; i < n; i++) {
    const [x, z] = [(i / cells - 0.5) * side, (j / cells - 0.5) * side];
    const out = Math.max(Math.abs(x), Math.abs(z));
    let h = 1.2 - 2.6 * smooth(36, 47, out);
    h += 5 * smooth(13, 4, Math.hypot(x - 26, z + 22));
    h -= 3.4 * smooth(8, 4.5, Math.hypot(x + 24, z + 18));
    heights[j * n + i] = Math.round(h * 100);
    paint[j * n + i] = out > 37 ? 2 : Math.hypot(x + 24, z + 18) < 9.5 ? 2 : Math.abs(x) < 2.2 && z > -30 && z < 30 ? 6 : h > 3 ? 1 : 0;
  }
const letters = (b: Uint8Array) => btoa(Array.from(b, (c) => String.fromCharCode(c)).join(''));

export const YARD = {
  format: 'zwo.world',
  version: 1,
  name: 'Quintal',
  land: { side, cells, heights: letters(new Uint8Array(heights.buffer)), paint: letters(paint), water: 0, beyond: 'sea' },
  sky: { look: 'theme', clouds: 0.4, haze: 0.3, wind: 0.4 },
  starts: [{ at: [0, 1.2, 14], turn: 180 }, { at: [1.5, 1.2, 15], turn: 180 }, { at: [-1.5, 1.2, 15], turn: 180 }],
  things: [
    { id: 'baobab', piece: 'tree.baobab', at: [-13, 1.1, 6], turn: 20 },
    { id: 'arvore1', piece: 'tree.round', at: [12, 1.15, 12] },
    { id: 'arvore2', piece: 'tree.round', at: [16, 1.15, 5], turn: 120, size: 0.9 },
    { id: 'm1', piece: 'coin', at: [0, 1.5, 8], tags: ['moeda'] },
    { id: 'm2', piece: 'coin', at: [0, 1.5, 5], tags: ['moeda'] },
    { id: 'm3', piece: 'coin', at: [0, 1.5, 2], tags: ['moeda'] },
    { id: 'm4', piece: 'coin', at: [4, 4.6, -3], tags: ['moeda'] },
    { id: 'gema', piece: 'gem', at: [26, 6.5, -22] },
    { id: 'p1', piece: 'pad.round', at: [4, 2, 0], color: 'main', does: { move: { by: [0, 2.2, 0], in: 2.4, wait: 0.5 } } },
    { id: 'p2', piece: 'pad.square', at: [7.5, 3.6, -4], color: 'coral', does: { move: { by: [0, 0, -5], in: 3, wait: 0.4 } } },
    { id: 'p3', piece: 'pad.long', at: [7.5, 3.8, -13], color: 'sun', does: { crumble: { after: 0.7, back: 3 } } },
    { id: 'p4', piece: 'pad.round', at: [3, 4.2, -14], color: 'sky', does: { blink: { on: 2.2, off: 1.4 } } },
    { id: 'mola', piece: 'pad.spring', at: [-4, 1.2, 0] },
    { id: 'barra', piece: 'bar.spin', at: [-9, 1.2, -6] },
    { id: 'martelo', piece: 'hammer', at: [0, 6.6, -9] },
    { id: 'fita', piece: 'belt', at: [10, 1.2, 0], turn: 0 },
    { id: 'vento', piece: 'fan', at: [14, 1.2, -6] },
    { id: 'escada', piece: 'ladder', at: [20, 1.2, -4], turn: 0 },
    { id: 'topo', piece: 'pad.square', at: [20, 5.1, -5.6], color: 'leaf' },
    { id: 'porta', piece: 'door.slide', at: [-4, 1.2, -16] },
    { id: 'botao', piece: 'button.floor', at: [-9, 1.2, -14], does: { button: { for: 'cofre' } } },
    { id: 'cofre', piece: 'door.slide', at: [-9, 1.2, -18], name: 'cofre', does: { opens: { by: [0, 2.8, 0], when: 'button', stays: 4 } } },
    { id: 'pa', piece: 'portal', at: [-20, 1.2, 14], turn: 90, name: 'cá', does: { send: { to: 'lá' } } },
    { id: 'pb', piece: 'portal', at: [20, 1.2, 18], turn: -90, name: 'lá', does: { send: { to: 'cá' } } },
    { id: 'c1', piece: 'gate.check', at: [0, 1.2, -6], does: { check: { n: 1 } } },
    { id: 'meta', piece: 'gate.finish', at: [0, 1.2, -26] },
    { id: 'bola', piece: 'ball.beach', at: [3, 1.6, 9], still: false },
    { id: 'bola2', piece: 'ball.foot', at: [-3, 1.6, 9], still: false },
    { id: 'cx1', piece: 'crate', at: [6, 1.2, 9], still: false },
    { id: 'cx2', piece: 'crate', at: [6, 2.25, 9], still: false, turn: 20 },
    { id: 'cx3', piece: 'crate', at: [7.2, 1.2, 9.3], still: false },
    { id: 'barril', piece: 'barrel', at: [-24, 1, -18], still: false },
    { id: 'sino', piece: 'drum', at: [-6, 1.2, 11], name: 'sino' },
    { id: 'banco', piece: 'bench', at: [4.5, 1.2, 15], turn: -90 },
    { id: 'carro', piece: 'car.candongueiro', at: [-6, 1.2, 20], turn: 90 },
    { id: 'dongo', piece: 'boat.dongo', at: [0, 0, 44], turn: 90 },
    { id: 'asa', piece: 'glider', at: [26, 7.8, -20], turn: 180 },
    { id: 'lago', piece: 'pool.round', at: [14, 1.2, 22] },
    { id: 'placa', piece: 'flag', at: [2.4, 1.2, 11], does: { says: { text: { pt: 'Corre até à meta', en: 'Run to the end' }, near: 2.5 } } },
  ],
};
