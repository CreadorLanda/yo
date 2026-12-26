import { zwo, type Room } from '@zwosocial/games';
import { draw, pitAt, play, still } from './draw';
import { begin, best, moves, sow, type Board, type Side } from './rules';
import { hush, wake } from './sound';

await zwo.ready();

const say = zwo.pt
  ? {
      how: 'Toca numa cova tua. Se a última semente deixar lá 2 ou 3, são tuas.',
      yours: 'A tua vez',
      theirs: (who: string) => `Vez de ${who}`,
      won: (who: string) => `${who} ganhou`,
      me: 'Ganhaste',
      draw: 'Empate',
      robot: 'Computador',
      again: 'Outra vez',
      invite: 'Convidar alguém',
      join: 'Jogar com alguém',
      over: 'A sala fechou',
    }
  : {
      how: 'Sow a pit of yours. If the last seed leaves 2 or 3 over there, take them.',
      yours: 'Your turn',
      theirs: (who: string) => `${who}’s turn`,
      won: (who: string) => `${who} won`,
      me: 'You won',
      draw: 'A draw',
      robot: 'Computer',
      again: 'Again',
      invite: 'Invite somebody',
      join: 'Play with somebody',
      over: 'The room is closed',
    };
const news = document.getElementById('news')!;
const ask = document.getElementById('ask') as HTMLButtonElement;

let room: Room | null = null;
let touched: number | null = null;
/** The first few turns say how it is played. */
let learnt = zwo.storage.get('turns', 0);

async function join() {
  room = await zwo.rooms.join();
  if (!room) return offer(say.join, join);
  const here = room;
  const turns = here.turns();
  // Whoever sits in chair 0 plays side 0, whoever they are. So somebody who arrives finds a board that waits for them.
  const start = (side: Side) => {
    here.set('board', begin(side));
    turns.next(here.players.find((p) => p.seat === side));
  };
  if (here.isHost && !here.get('board')) start(0);
  // A second player came to a chair that the computer was sitting in: they begin together.
  here.on('join', (player) => !player.watching && here.isHost && start(0));

  here.on('state', (key, value) => {
    if (key !== 'board') return;
    const board = value as Board;
    // The board is all that travels. Each phone works out by itself how the seeds got there.
    play(board, () => board.over && here.me.seat === winner(board) && here.me.set('wins', here.me.get('wins', 0) + 1));
  });
  here.on('end', () => {
    room = null;
    news.textContent = say.over;
    offer(say.join, join);
  });
  again = () => start(here.get<Board>('board')!.side);
}
let again = () => {};
function offer(words: string, then: () => void) {
  ask.textContent = words;
  ask.onclick = then;
  ask.hidden = false;
}

const winner = ({ taken: [a, b] }: Board): Side | null => (a === b ? null : a > b ? 0 : 1);

function move(here: Room, board: Board, pit: number) {
  here.set('board', sow(board, pit));
  here.turns().next();
}

let thinks = 0;
function step(here: Room, now: number) {
  const board = here.get<Board>('board');
  if (!board) return;
  const { me } = here;
  const turns = here.turns();
  // Whoever watches sees it from chair 0.
  const seat = (me.seat ?? 0) as Side;
  const nameOf = (side: Side) => here.players.find((p) => p.seat === side)?.name ?? say.robot;
  const free = !board.over && turns.isMine && still();
  const mine = free && board.side === seat;

  // It is my turn, but at the chair of nobody: the computer sits there, and this phone plays for it.
  if (free && !mine) {
    thinks ||= now + 700;
    if (now > thinks) move(here, board, best(board));
  } else thinks = 0;

  const won = winner(board);
  news.textContent = board.over
    ? still()
      ? won === null
        ? say.draw
        : won === me.seat
          ? say.me
          : say.won(nameOf(won))
      : ''
    : board.side !== seat || me.watching
      ? say.theirs(nameOf(board.side))
      : learnt < 3
        ? say.how
        : say.yours;
  // At the end the board is empty, and the way to begin again is in the middle of it.
  const alone = here.players.length === 1 && zwo.can('invite');
  ask.className = board.over ? 'middle' : '';
  if (board.over && still() && !me.watching) offer(say.again, () => again());
  else if (alone && !board.over) offer(say.invite, () => void zwo.invite());
  else ask.hidden = true;

  const people = ([0, 1] as const).map((side) => {
    const player = here.players.find((p) => p.seat === side);
    return { name: nameOf(side), wins: player?.get('wins', 0) ?? 0, color: player?.color ?? zwo.theme.dim, away: !!player?.away };
  });
  draw({ board, seat, people, can: mine ? moves(board) : [], touched, button: alone });
  // There is a picture, and the app can take its cover away. Only the first time counts.
  zwo.painted();
}

// A finger can slide from pit to pit to see where the seeds would end, and lets go where it wants to sow.
const canvas = document.querySelector('canvas')!;
const touch = (e: PointerEvent) => {
  const board = room?.get<Board>('board');
  if (!room || !board || !room.turns().isMine || board.side !== room.me.seat || !still()) return null;
  const pit = pitAt(e.clientX, e.clientY);
  return pit !== null && moves(board).includes(pit) ? pit : null;
};
canvas.addEventListener('pointerdown', (e) => (wake(), (touched = touch(e))));
canvas.addEventListener('pointermove', (e) => touched !== null && e.buttons && (touched = touch(e) ?? touched));
canvas.addEventListener('pointerup', (e) => {
  wake();
  const pit = touch(e);
  const board = room?.get<Board>('board');
  if (room && board && pit !== null && pit === touched) {
    move(room, board, pit);
    zwo.storage.set('turns', ++learnt);
    zwo.haptic('light');
  }
  touched = null;
});
canvas.addEventListener('pointercancel', () => (touched = null));
zwo.on('pause', hush);
zwo.on('resume', wake);

requestAnimationFrame(function frame(now) {
  requestAnimationFrame(frame);
  if (room) step(room, now);
});
void join();
