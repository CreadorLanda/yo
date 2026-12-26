import type { Both, V3 } from '../../../world/src/piece.ts';

/** Which way, in words: the six that somebody would say, in the directions of the thing itself. */
const WAYS: readonly { id: string; way: V3; name: Both }[] = [
  { id: 'up', way: [0, 1, 0], name: { pt: 'para cima', en: 'up' } },
  { id: 'down', way: [0, -1, 0], name: { pt: 'para baixo', en: 'down' } },
  { id: 'ahead', way: [0, 0, 1], name: { pt: 'para a frente', en: 'ahead' } },
  { id: 'behind', way: [0, 0, -1], name: { pt: 'para trás', en: 'back' } },
  // What looks at us has its left on our right.
  { id: 'left', way: [1, 0, 0], name: { pt: 'para a esquerda', en: 'to the left' } },
  { id: 'right', way: [-1, 0, 0], name: { pt: 'para a direita', en: 'to the right' } },
];
export const SLANTED = { id: 'slanted', name: { pt: 'na diagonal', en: 'at a slant' } };
export const WHERES = {
  all: [...WAYS.map(({ id, name }) => ({ id, name })), SLANTED],
  nearest(by: V3): string {
    const long = Math.hypot(...by) || 1;
    return WAYS.find((w) => (w.way[0] * by[0] + w.way[1] * by[1] + w.way[2] * by[2]) / long > 0.94)?.id ?? SLANTED.id;
  },
  of(id: string, long: number): V3 {
    const it = WAYS.find((w) => w.id === id)?.way ?? [0, 0.7, 0.7];
    return it.map((v) => Math.round(v * long * 100) / 100) as V3;
  },
};
