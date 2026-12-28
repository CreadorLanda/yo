import type { CheckersView, ChessView, Connect4View, DuelView, IrritesView, LudoView, MakaCard, MakaColor, MakaView, PlayMatch, PlayMove, PlayTable } from '@/data/api/play';
import { goesTo, LUDO_END, LUDO_HOME, sentHome } from '@/data/play-ludo';
import { played } from '@/data/play-irrites';
import { equals, MAKA } from '@/data/play-model';

/**
 * The table as it will be once my own move gets to the server, so that a piece
 * lands when the finger lets go and not when the network answers. The server
 * still decides: this only shows moves it has said are allowed, and whatever it
 * sends takes the place of what is guessed here. What only it knows, like the
 * card that comes from the stock, is not guessed.
 */

const GIVES: Record<string, number> = { '+2': 2, '+4': 4 };
const anyColour = (c: MakaCard) => c.value === 'wild' || c.value === '+4';

/** The turn a table is at, as moves are stamped with it. Null: a game that has no turns to tell apart. */
export function plyOf(table: PlayTable): number | null {
  const view = table.match?.view;
  if (!view) return null;
  if (table.game === MAKA) return (view as MakaView).event.seq;
  if ('plies' in view) return view.plies;
  return 'ply' in view ? view.ply : null;
}

/** The table after this move of mine, or null when it is not for this phone to say. */
export function foresee(table: PlayTable, me: string, move: PlayMove, now: number): PlayTable | null {
  const match = table.match;
  if (!match || match.over || match.turn !== me) return null;
  const next =
    table.game === MAKA
      ? maka(match, me, move, now)
      : table.game === 'chess'
        ? duel(match, chess(match.view as ChessView, move), now, true)
        : table.game === 'checkers'
          ? duel(match, checkers(match.view as CheckersView, move), now, true)
          : table.game === 'connect4'
            ? duel(match, connect4(match.view as Connect4View, move), now, false)
            : table.game === 'ludo'
              ? ludo(match, me, move, now)
              : table.game === 'irrites'
                ? irrites(match, me, move)
                : null;
  return next && { ...table, match: next };
}

const iso = (ms: number) => new Date(ms).toISOString();

/** What every game for two does with a turn. `banked`: thinking takes from one clock for the whole game. */
function duel(match: PlayMatch, moved: Partial<ChessView> | Partial<CheckersView> | Partial<Connect4View> | null, now: number, banked: boolean): PlayMatch | null {
  const was = match.view as DuelView;
  if (!moved || was.side < 0) return null;
  const other = 1 - was.side;
  const bank = [...was.bank_ms] as [number, number];
  if (banked && match.turn_deadline) bank[was.side] = Math.max(0, Date.parse(match.turn_deadline) - now);
  // Playing on is declining.
  const draw_by = was.draw_by === other ? -1 : was.draw_by;
  return {
    ...match,
    view: { ...was, ...moved, plies: was.plies + 1, bank_ms: bank, draw_by } as PlayMatch['view'],
    turn: was.players[other],
    turn_started_at: iso(now),
    turn_deadline: iso(now + bank[other]),
  };
}

function chess(view: ChessView, move: PlayMove): Partial<ChessView> | null {
  const [from, to] = [Number(move.from), Number(move.to)];
  if (move.type !== 'move' || !view.legal[String(from)]?.includes(to)) return null;
  const board = [...view.board];
  const piece = board[from];
  const kind = piece.toLowerCase();
  let gone = board[to];
  // A pawn that goes aside into an empty square takes the one beside it.
  if (kind === 'p' && gone === '.' && from % 8 !== to % 8) {
    const beside = Math.floor(from / 8) * 8 + (to % 8);
    gone = board[beside];
    board[beside] = '.';
  }
  board[from] = '.';
  const promo = typeof move.promo === 'string' ? move.promo : '';
  board[to] = promo ? (piece === 'P' ? promo.toUpperCase() : promo) : piece;
  if (kind === 'k' && Math.abs(to - from) === 2) {
    const [rook, lands] = to > from ? [from + 3, from + 1] : [from - 4, from - 1];
    board[lands] = board[rook];
    board[rook] = '.';
  }
  return { board: board.join(''), last: [from, to], legal: {}, check: false, taken: gone === '.' ? view.taken : view.taken + gone };
}

function checkers(view: CheckersView, move: PlayMove): Partial<CheckersView> | null {
  const path = Array.isArray(move.path) ? (move.path as number[]) : [];
  const chosen = move.type === 'move' ? view.legal.find((m) => m.path.join() === path.join()) : undefined;
  if (!chosen) return null;
  const board = [...view.board];
  const [from, to] = [path[0], path[path.length - 1]];
  const piece = board[from];
  board[from] = '.';
  for (const sq of chosen.taken ?? []) board[sq] = '.';
  // Crowned where it stops, not where it passes.
  const row = Math.floor(to / 8);
  board[to] = (piece === 'w' && row === 0) || (piece === 'b' && row === 7) ? piece.toUpperCase() : piece;
  return { board: board.join(''), last_path: path, last_taken: chosen.taken ?? [], legal: [] };
}

function connect4(view: Connect4View, move: PlayMove): Partial<Connect4View> | null {
  const col = Number(move.col);
  if (move.type !== 'drop' || !view.legal.includes(col)) return null;
  let cell = col + 35;
  while (cell >= 0 && view.board[cell] !== '.') cell -= 7;
  if (cell < 0) return null;
  return { board: view.board.slice(0, cell) + String(view.side) + view.board.slice(cell + 1), last: cell, legal: [] };
}

/** A piece that goes where the die said. What falls, and who has finished, is for the server. */
function ludo(match: PlayMatch, me: string, move: PlayMove, now: number): PlayMatch | null {
  const view = match.view as LudoView;
  const seat = view.seats.findIndex((s) => s.user_id === me);
  const piece = Number(move.piece);
  if (move.type !== 'move' || seat < 0 || !view.die || !view.movable.includes(piece)) return null;
  const from = view.seats[seat].pieces[piece];
  const to = goesTo(from, view.die);
  const sent = sentHome(view.seats, seat, to);
  const seats = view.seats.map((s, i) => ({
    ...s,
    pieces: s.pieces.map((at, n) => (i === seat ? (n === piece ? to : at) : sent.some((x) => x.by === s.user_id && x.piece === n) ? LUDO_HOME : at)),
  }));
  if (seats[seat].pieces.every((at) => at === LUDO_END)) return null;
  const again = view.die === 6 || sent.length > 0 || to === LUDO_END;
  const next = again ? seat : [...seats.keys()].map((i) => (seat + 1 + i) % seats.length).find((i) => !seats[i].gone && !seats[i].place) ?? seat;
  const long = Date.parse(match.turn_deadline ?? '') - Date.parse(match.turn_started_at ?? '');
  return {
    ...match,
    turn: seats[next].user_id,
    turn_started_at: iso(now),
    turn_deadline: iso(now + (long || 0)),
    view: {
      ...view, seats, phase: 'roll', ply: view.ply + 1, die: undefined, movable: [], can_roll: again,
      event: { seq: view.event.seq + 1, kind: 'move', by: me, die: view.die, piece, from, to, ...(sent.length ? { sent } : {}), ...(again ? { again } : {}) },
    },
  };
}

function maka(match: PlayMatch, me: string, move: PlayMove, now: number): PlayMatch | null {
  const view = match.view as MakaView;
  const seat = view.seats.findIndex((s) => s.user_id === me);
  const long = Date.parse(match.turn_deadline ?? '') - Date.parse(match.turn_started_at ?? '');
  const clock = { turn_started_at: iso(now), turn_deadline: iso(now + (long || 0)) };
  const seq = view.event.seq + 1;
  const nobody = { playable: [], can_draw: false, can_pass: false, drew: undefined, exposed: '' };
  const after = (dir: number, n: number) => view.seats[(((seat + n * dir) % view.seats.length) + view.seats.length) % view.seats.length].user_id;

  if (move.type === 'pass') {
    if (!view.can_pass) return null;
    return { ...match, ...clock, turn: after(view.dir, 1), view: { ...view, ...nobody, event: { seq, kind: 'pass', by: me } } };
  }
  const card = view.hand.find((c) => c.id === move.card);
  const first = card && anyColour(card) ? (move.color as MakaColor | undefined) : card?.color;
  if (move.type !== 'play' || seat < 0 || !card || !first || !view.playable.includes(card.id)) return null;

  // Equal ones go down with it, the last of them on top.
  const more = ((move.more as number[] | undefined) ?? []).map((id) => view.hand.find((c) => c.id === id && c.id !== card.id && !!c.color && c.value === card.value));
  if (more.some((c) => !c)) return null;
  const cards = [card, ...(more as MakaCard[])];
  const top = cards[cards.length - 1];
  const hand = view.hand.filter((c) => !cards.includes(c));
  const called = view.seats[seat].called && hand.length === 1;
  const color = anyColour(top) ? first : top.color!;
  const dir = (card.value === 'reverse' && cards.length % 2 ? -view.dir : view.dir) as 1 | -1;
  const gives = (GIVES[card.value] ?? 0) * cards.length;
  // With two people, turning round gives the turn back.
  const skips = gives > 0 || card.value === 'skip' || (card.value === 'reverse' && view.seats.length === 2);
  const target = skips && hand.length ? after(dir, 1) : undefined;
  const turn = hand.length ? after(dir, card.value === 'skip' ? 1 + Math.min(cards.length, view.seats.length - 1) : skips ? 2 : 1) : me;
  const follows = hand.some((c) => c.color === color);
  const again = turn === me && hand.length > 0;
  const playable = again ? hand.filter((c) => c.value === 'wild' || (c.value === '+4' && !follows) || (!!c.color && (c.color === color || c.value === card.value))).map((c) => c.id) : [];
  return {
    ...match,
    ...clock,
    turn,
    view: {
      ...view,
      ...nobody,
      hand,
      top,
      color,
      dir,
      deck_size: Math.max(0, view.deck_size - (target ? gives : 0)),
      seats: view.seats.map((s) =>
        s.user_id === me ? { ...s, cards: hand.length, called } : s.user_id === target && gives ? { ...s, cards: s.cards + gives, called: false } : s,
      ),
      playable,
      can_draw: again,
      // With two left it can be said before the next one goes down.
      can_call: !called && (hand.length === 1 || (again && playable.some((id) => hand.length - (view.sets ? equals(hand, id).length : 0) <= 2))),
      exposed: hand.length === 1 && !called ? me : '',
      event: { seq, kind: 'play', by: me, card: top, ...(cards.length > 1 ? { cards } : {}), ...(target ? { target } : {}), ...(gives && target ? { count: gives } : {}) },
    },
  };
}

/** The cap that was touched goes at once. What follows from it, a bonus or whose turn it is, is for the server. */
function irrites(match: PlayMatch, me: string, move: PlayMove): PlayMatch | null {
  const view = match.view as IrritesView;
  const seat = view.seats.findIndex((s) => s.user_id === me);
  const step = view.moves.find((m) => m.piece === Number(move.piece) && m.n === Number(move.n));
  if (move.type !== 'move' || seat < 0 || !step) return null;
  const seats = played(view.seats, seat, step);
  if (seats[seat].pieces.every((at) => at === LUDO_END)) return null;
  const left = [...view.left];
  if (!view.bonus) left.splice(left.indexOf(step.n), 1);
  return {
    ...match,
    view: { ...view, seats, left, bonus: 0, moves: [], ply: view.ply + 1, event: { seq: view.event.seq + 1, kind: 'move', by: me, steps: [{ ...step, ...(view.bonus ? { bonus: true } : {}) }] } },
  };
}
