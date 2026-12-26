import type { Both, Group, Piece } from '../../../world/src/piece.ts';

/** The shelf: every piece, in its group, and found by whatever word somebody has for it. */

export const GROUPS: readonly { id: Group; name: Both }[] = [
  { id: 'play', name: { pt: 'Percurso', en: 'Course' } },
  { id: 'nature', name: { pt: 'Natureza', en: 'Nature' } },
  { id: 'land', name: { pt: 'Terra', en: 'Land' } },
  { id: 'houses', name: { pt: 'Casas', en: 'Houses' } },
  { id: 'street', name: { pt: 'Rua', en: 'Street' } },
  { id: 'things', name: { pt: 'Coisas', en: 'Things' } },
  { id: 'light', name: { pt: 'Luz', en: 'Light' } },
  { id: 'water', name: { pt: 'Água', en: 'Water' } },
  { id: 'rides', name: { pt: 'Andar', en: 'Rides' } },
];
/** What people write when they think of what a thing does, and not of what it is. */
const VERBS: Record<string, string> = {
  bounce: 'saltar pular mola trampolim atirar jump bounce throw launch trampoline',
  take: 'apanhar ganhar pontos moeda premio pick collect points reward',
  check: 'checkpoint guardar voltar ponto save respawn',
  finish: 'meta fim chegada ganhar corrida finish end win race goal',
  spin: 'rodar girar volta spin rotate turn',
  swing: 'baloicar balancar swing pendulum',
  send: 'teleporte teletransporte passagem portal teleport warp',
  opens: 'porta abrir fechar door open',
  button: 'botao carregar button press switch',
  push: 'empurrar vento levar push wind conveyor',
  slip: 'escorregar gelo slide slip ice',
  sits: 'sentar descansar sit seat rest',
  rides: 'conduzir andar carro barco voar drive ride car boat fly vehicle',
  climbs: 'trepar subir climb',
  swims: 'nadar agua swim water',
};

export const plain = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

type Entry = { piece: Piece; name: string; words: string[]; verbs: string[] };
const known = new WeakMap<object, Entry[]>();
function entries(pieces: Readonly<Record<string, Piece>>): Entry[] {
  let it = known.get(pieces);
  if (it) return it;
  it = Object.values(pieces).map((piece) => {
    const group = GROUPS.find((g) => g.id === piece.group);
    const more = [piece.words ?? '', piece.id, group?.name.pt ?? '', group?.name.en ?? '', ...(piece.body ? ['cai rola empurra corpo falls rolls body'] : [])];
    const all = (s: string[]) => [...new Set(plain(s.join(' ')).split(' '))];
    return { piece, name: `${plain(piece.name.pt)} ${plain(piece.name.en)}`, words: all(more), verbs: all(Object.keys(piece.does ?? {}).map((d) => VERBS[d] ?? '')) };
  });
  known.set(pieces, it);
  return it;
}
/** How many letters are different, up to two. */
function off(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** The pieces that somebody means with these words, the likeliest first. Without any, all of them in the order of their groups. */
export function find(pieces: Readonly<Record<string, Piece>>, said: string): Piece[] {
  const asked = plain(said).split(' ').filter(Boolean);
  const all = entries(pieces);
  if (!asked.length) return [...all].sort((a, b) => rank(a.piece) - rank(b.piece)).map((e) => e.piece);
  const score = (e: Entry): number => {
    let sum = 0;
    for (const word of asked) {
      const names = e.name.split(' ');
      const best = names.includes(word)
        ? 10
        : names.some((n) => n.startsWith(word))
          ? 8
          : e.words.includes(word) || e.verbs.includes(word)
            ? (e.words.includes(word) ? 5 : 0) + (e.verbs.includes(word) ? 2 : 0) + 1
            : [...e.words, ...e.verbs].some((w) => w.startsWith(word))
              ? 4
              : word.length > 3 && [...names, ...e.words, ...e.verbs].some((w) => w.length > 3 && (off(word, w) < 2 || (w.length > word.length && off(word, w.slice(0, word.length)) < 2)))
                ? 2
                : 0;
      if (!best) return 0;
      sum += best;
    }
    return sum;
  };
  return all
    .map((e) => ({ piece: e.piece, much: score(e) }))
    .filter((e) => e.much)
    .sort((a, b) => b.much - a.much || rank(a.piece) - rank(b.piece))
    .map((e) => e.piece);
}
const rank = (p: Piece) => GROUPS.findIndex((g) => g.id === p.group);
