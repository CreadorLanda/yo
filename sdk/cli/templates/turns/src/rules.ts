// Ouri, or oware, as it is played in half of Africa. Two rows of six pits, four seeds in each. On your turn you take all
// the seeds of one of your pits and sow them one by one in the pits that follow, all around the board. If the last one
// falls on the other side and leaves two or three there, those are yours, and so are the ones just before it if they are
// two or three as well. Whoever has more than half of the 48 wins.

/** The pits of side 0 are 0 to 5, and those of side 1 are 6 to 11. Sowing goes up the numbers and round again. */
export type Side = 0 | 1;
export type Board = {
  pits: number[];
  /** What each side has taken. */
  taken: [number, number];
  /** Whose turn it is, by the side they sit on. */
  side: Side;
  /** The pit that was sown last, to show it on every phone. */
  from: number | null;
  /** How many turns have been played, and how many of the last ones took nothing. */
  turn: number;
  quiet: number;
  over: boolean;
};

export const begin = (side: Side): Board => ({
  pits: Array<number>(12).fill(4),
  taken: [0, 0],
  side,
  from: null,
  turn: 0,
  quiet: 0,
  over: false,
});

export const sideOf = (pit: number): Side => (pit < 6 ? 0 : 1);
const mine = (side: Side) => [0, 1, 2, 3, 4, 5].map((i) => i + side * 6);
const sum = (board: Board, side: Side) => mine(side).reduce((all, pit) => all + board.pits[pit], 0);

/** Every pit that gets a seed, in order. The one they came from is passed over. */
export function path(pits: number[], from: number): number[] {
  const way: number[] = [];
  for (let at = from; way.length < pits[from];) {
    at = (at + 1) % 12;
    if (at !== from) way.push(at);
  }
  return way;
}

/** What is taken when the last seed falls there, from that pit back. */
export function catchAt(pits: number[], last: number, side: Side): number[] {
  const caught: number[] = [];
  for (let at = last; sideOf(at) !== side && (pits[at] === 2 || pits[at] === 3); at = (at + 11) % 12) caught.push(at);
  // Nobody may be left with nothing: then the seeds stay where they are.
  const left = mine(side === 0 ? 1 : 0).reduce((all, pit) => all + (caught.includes(pit) ? 0 : pits[pit]), 0);
  return left ? caught : [];
}

/** The pits that can be sown now. Whoever has seeds has to give some to whoever has none, if they can. */
export function moves(board: Board): number[] {
  const all = mine(board.side).filter((pit) => board.pits[pit] > 0);
  if (sum(board, board.side === 0 ? 1 : 0)) return all;
  return all.filter((pit) => path(board.pits, pit).some((at) => sideOf(at) !== board.side));
}

export function sow(board: Board, from: number): Board {
  const { side } = board;
  const pits = [...board.pits];
  const way = path(pits, from);
  pits[from] = 0;
  for (const pit of way) pits[pit]++;
  const taken: [number, number] = [...board.taken];
  const caught = catchAt(pits, way[way.length - 1], side);
  for (const pit of caught) {
    taken[side] += pits[pit];
    pits[pit] = 0;
  }
  const next: Board = {
    pits,
    taken,
    side: side === 0 ? 1 : 0,
    from,
    turn: board.turn + 1,
    quiet: caught.length ? 0 : board.quiet + 1,
    over: false,
  };
  // It ends when somebody has more than half, when nobody can go on, or when seeds have only been going round.
  next.over = Math.max(...taken) > 24 || taken[0] + taken[1] === 48 || !moves(next).length || next.quiet > 16;
  // What is left on the board goes to the side where it is.
  if (next.over)
    for (const it of [0, 1] as const) for (const pit of mine(it)) [taken[it], pits[pit]] = [taken[it] + pits[pit], 0];
  return next;
}

/** A plain player for an empty chair: it takes the most it can, and looks at what that would let the other take. */
export function best(board: Board): number {
  const gain = (after: Board, side: Side) => after.taken[side] - board.taken[side];
  const worth = (pit: number) => {
    const after = sow(board, pit);
    const reply = after.over ? 0 : Math.max(0, ...moves(after).map((it) => gain(sow(after, it), after.side)));
    return gain(after, board.side) - reply * 0.8 + Math.random() * 0.4;
  };
  return moves(board)
    .map((pit) => [worth(pit), pit])
    .sort((a, b) => b[0] - a[0])[0][1];
}
