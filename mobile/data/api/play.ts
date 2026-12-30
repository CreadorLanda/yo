import type { MAKA } from '@/data/play-model';

import { api } from './client';

/**
 * Game tables: a video room with a game in the middle.
 *
 * The server holds the game and judges every move. What arrives here is this
 * person's view of it, with the moves they may make, so no screen carries a
 * copy of the rules and nobody's hand is ever on someone else's phone.
 */

export type GameId = typeof MAKA | 'burro' | 'sueca' | 'ludo' | 'irrites' | 'life' | 'chess' | 'checkers' | 'connect4';
export type TableAccess = 'friends' | 'ask' | 'open';
export type TableStatus = 'lobby' | 'playing' | 'finished';
/** Where a game can happen besides a table of its own. */
export type PlaceKind = 'call' | 'live';

export type PlayPerson = {
  user_id: string;
  name: string;
  username: string;
  avatar: string;
  seat: number;
  wins: number;
  /** May their voice and video reach the table. */
  media_ok: boolean;
  /** Wants another game, at a table of two strangers. */
  ready: boolean;
  /** The viewer already has a chat with them. */
  friend: boolean;
  /** Came only to watch, at a game that runs in a page. */
  watching?: boolean;
};

export type PlayAsker = Pick<PlayPerson, 'user_id' | 'name' | 'username' | 'avatar'>;

export type DuelView = {
  /** players[0] moves first. */
  players: [string, string];
  bank_ms: [number, number];
  /** This person's side, -1 when watching. */
  side: number;
  /** The side offering a draw, -1 when nobody is. */
  draw_by: number;
  plies: number;
};

export type ChessView = DuelView & {
  board: string;
  last: number[];
  check: boolean;
  legal: Record<string, number[]>;
  moves: string[];
  taken: string;
};

export type CheckersMove = { path: number[]; taken?: number[] };
export type CheckersView = DuelView & {
  board: string;
  last_path: number[];
  last_taken: number[];
  legal: CheckersMove[];
};

export type Connect4View = DuelView & {
  board: string;
  last: number;
  line?: number[];
  legal: number[];
};

export type MakaColor = 'r' | 'y' | 'g' | 'b';
export type MakaCard = { id: number; color?: MakaColor; value: string };
export type MakaEvent = {
  seq: number;
  /** MAKA: someone said it, with one card left. */
  kind: 'deal' | 'play' | 'draw' | 'pass' | typeof MAKA | 'catch' | 'left';
  by?: string;
  target?: string;
  count?: number;
  card?: MakaCard;
  /** All of them, when equal ones went down together: `card` is the last. */
  cards?: MakaCard[];
  auto?: boolean;
};
export type MakaView = {
  seats: { user_id: string; cards: number; called: boolean }[];
  hand: MakaCard[];
  playable: number[];
  /** Equal cards may go down together. A server from before it says nothing. */
  sets?: boolean;
  can_draw: boolean;
  can_pass: boolean;
  can_call: boolean;
  /** Who went down to one card without saying it, and can be caught. */
  exposed: string;
  top: MakaCard;
  color: MakaColor;
  dir: 1 | -1;
  deck_size: number;
  drew?: number;
  event: MakaEvent;
};

/** Copas, ouros, espadas, paus. */
export type Suit = 'h' | 'd' | 's' | 'c';
/** `rank` is 2 to 14: 11 the jack, 12 the queen, 13 the king, 14 the ace. */
export type FrenchCard = { id: number; suit: Suit; rank: number };
export type PlayedCard = { by: string; card: FrenchCard };

export type BurroEvent = {
  seq: number;
  /** `take`: they drew with no stock left, and picked up the trick. */
  kind: 'deal' | 'play' | 'draw' | 'take' | 'give' | 'left';
  by?: string;
  target?: string;
  card?: FrenchCard;
  /** How many cards were drawn, also on the way to one played late. Those picked up from the table are not in it. */
  count?: number;
  /** The cards of past tricks went back to the stock: only a server from before they stopped doing it. */
  shuffled?: boolean;
  /** Their time ran out, and the table did it for them. */
  auto?: boolean;
};
export type BurroView = {
  /** In playing order: each sits to the right of the one before. `place` is the order they went out in, 0 while they play. */
  seats: { user_id: string; cards: number; place: number; gone: boolean }[];
  hand: FrenchCard[];
  /** `give`: whoever took a trick with their last card says who opens the next. */
  phase: 'lead' | 'follow' | 'give' | 'over';
  /** The turn a move is for: one that arrives twice, or late, counts once. */
  ply: number;
  /** The suit to follow, empty before a trick is opened. */
  suit: Suit | '';
  trick: PlayedCard[];
  /** The trick before, kept to be shown. `seq` is the event that finished it, and `taker` who had to pick it up. */
  last_trick?: { cards: PlayedCard[]; winner: string; seq: number; taker?: string };
  stock: number;
  discard: number;
  playable: number[];
  can_draw: boolean;
  /** Nothing is left to draw: a draw picks up the cards on the table. */
  must_take: boolean;
  /** They can follow, and may draw first all the same: from the stock, or the table when there is none. */
  may_draw?: boolean;
  can_give: boolean;
  /** Who may be given the lead, while it is being given. */
  left?: string;
  right?: string;
  event: BurroEvent;
  /** First to last, once there is a result. */
  standings?: string[];
  burro?: string;
};

/** How a hand of Sueca ended. The two numbers are the pairs': seats 0 and 2, seats 1 and 3. */
export type SuecaHand = {
  points: [number, number];
  tricks: [number, number];
  /** Who won it, -1 for nobody, and how many games it gave them. */
  pair: -1 | 0 | 1;
  games: number;
  /** It ended early: whoever led had only cards that nobody could beat. */
  shown?: { by: string; cards: FrenchCard[] };
};
export type SuecaEvent = {
  seq: number;
  kind: 'deal' | 'play' | 'left' | 'back' | 'wait';
  by?: string;
  card?: FrenchCard;
  /** The table played for them. */
  auto?: boolean;
};
export type SuecaView = {
  /** In playing order: each sits to the right of the one before, across from their partner. `away`: the table plays for them. */
  seats: { user_id: string; cards: number; away: boolean }[];
  hand: FrenchCard[];
  /** `count`: a hand has just ended. `wait`: someone is missing, and the match goes on when there are four. */
  phase: 'play' | 'count' | 'wait' | 'over';
  ply: number;
  dealer: string;
  trump: Suit;
  /** The dealer's last card, which everybody saw. */
  trump_card: FrenchCard;
  trick: PlayedCard[];
  last_trick?: { cards: PlayedCard[]; winner: string; seq: number };
  playable: number[];
  can_next: boolean;
  /** The table is playing for me, and I can take my cards again. */
  can_back: boolean;
  /** Points of this hand, absent while the table hides them. */
  points?: [number, number];
  tricks: [number, number];
  /** Games won, of the `target` that end the match. */
  games: [number, number];
  target: number;
  /** 1, and one more for each hand tied since the last one won. */
  stake: number;
  result?: SuecaHand;
  /** Every hand of the match so far. */
  played: SuecaHand[];
  event: SuecaEvent;
};

export type LudoSeat = {
  user_id: string;
  /** Which of the four corners is theirs, 0 to 3 round the table. */
  color: number;
  /** Where each piece is: -1 at home, 0 where it comes out, 56 at the end. */
  pieces: number[];
  /** The order they finished in, from 1. 0 while they play. */
  place: number;
  gone: boolean;
};
export type LudoEvent = {
  seq: number;
  /** A `roll` says the move too when there was only one to make. */
  kind: 'start' | 'roll' | 'move' | 'left';
  by?: string;
  die?: number;
  piece?: number;
  from: number;
  to: number;
  /** Who was sent home. */
  sent?: { by: string; piece: number; from: number }[];
  /** The same person throws once more. */
  again?: boolean;
  /** The third six in a row, which is not played. */
  lost?: boolean;
  /** The table did it for them. */
  auto?: boolean;
};
export type LudoView = {
  /** In playing order. */
  seats: LudoSeat[];
  phase: 'roll' | 'move' | 'over';
  ply: number;
  /** What fell, while the piece is being chosen. */
  die?: number;
  can_roll: boolean;
  /** The pieces I may move now. Of those on one square, one. */
  movable: number[];
  /** Two of a colour on a square let nobody else through. */
  blocks: boolean;
  event: LudoEvent;
  /** First to last, once there is a result. */
  standings?: string[];
};

/** A move there is to make at Não te irrites, with all that it does. */
export type IrritesMove = {
  piece: number;
  /** The die, or the squares of the bonus. */
  n: number;
  from: number;
  to: number;
  /** The second piece that comes out with the first six. */
  also?: number;
  /** Who is sent back to base. */
  sent?: { by: string; piece: number; from: number }[];
};
export type IrritesStep = IrritesMove & { bonus?: boolean };
export type IrritesEvent = {
  seq: number;
  kind: 'start' | 'roll' | 'move' | 'left';
  by?: string;
  /** What fell, in a `roll`. */
  dice?: number[];
  /** What was moved, in its order. A `roll` has those that nobody had to choose. */
  steps?: IrritesStep[];
  /** Each bonus that no piece could go. */
  lost?: number[];
  /** How many dice the same person throws now. */
  again?: number;
  auto?: boolean;
};
export type IrritesView = {
  /** In playing order. */
  seats: LudoSeat[];
  phase: 'roll' | 'move' | 'over';
  ply: number;
  /** How many dice are thrown next. */
  throw: number;
  /** What fell last, and what of it is still to be played. */
  dice: number[];
  left: number[];
  /** The bonus being played now, 0 when none is. */
  bonus: number;
  can_roll: boolean;
  /** What I may do now. Of the pieces on one square, one. */
  moves: IrritesMove[];
  event: IrritesEvent;
  standings?: string[];
};

/** A place on the road, in squares from the corner. `to`: where it goes on. */
export type LifeSquare = { kind: string; x: number; y: number; to?: number[] };
export type LifeCard = { id: string; n: number };
export type LifeCar = {
  user_id: string;
  /** Which of the six cars. */
  side: number;
  at: number;
  money: number;
  debt: number;
  career: string;
  salary: number;
  married: boolean;
  kids: number;
  /** Empty before there is one, `rent` for one who rents. */
  house: string;
  /** The order of arrival, from 1. */
  retired?: number;
  /** Once everybody is there: what the house sold for, and all of it together. */
  sale?: number;
  total?: number;
};
export type LifeNote = { kind: string; id?: string; n?: number };
export type LifeEvent = {
  seq: number;
  kind: 'start' | 'turn' | 'repay' | 'left';
  by?: string;
  roll?: number;
  /** The squares driven over, the one it began on first. */
  path?: number[];
  notes?: LifeNote[];
  auto?: boolean;
};
export type LifeView = {
  players: string[];
  road: LifeSquare[];
  cars: LifeCar[];
  /** What whoever is up is choosing. Empty: they spin. */
  ask: '' | 'path' | 'career' | 'marry' | 'lane' | 'house';
  /** Only for who has to choose. */
  options: LifeCard[];
  can_spin: boolean;
  can_repay: boolean;
  event: LifeEvent;
};

export type PlayMatch = {
  view: MakaView | BurroView | SuecaView | LudoView | IrritesView | LifeView | ChessView | CheckersView | Connect4View;
  turn?: string;
  turn_started_at?: string;
  turn_deadline?: string;
  over: boolean;
  winner?: string;
  /** Everyone who won, in a game that pairs win. */
  winners?: string[];
  reason?: string;
};

/** Burro: `hand`, how many cards each is dealt. Sueca: `short`, to two games; `points`, the count in sight during a hand. Ludo: `short`, two pieces each; `blocks`, two together close the way. */
export type TableOptions = { hand?: number; short?: boolean; points?: boolean; blocks?: boolean };

export type PlayTable = {
  id: string;
  host_id: string;
  game: GameId;
  access: TableAccess;
  /** match: two people the queue put together. call, live: a game inside one. */
  origin: 'table' | 'match' | PlaceKind;
  status: TableStatus;
  /** The chat it was opened in, only for people of that chat. */
  chat_id?: string;
  /** Opened in a chat, whichever that is. */
  from_chat: boolean;
  version: number;
  people: PlayPerson[];
  /** Who was chosen to play. Absent when nobody chose. */
  players?: string[];
  /** Filled for the host alone. */
  requests: PlayAsker[];
  match?: PlayMatch;
  /** This person may choose the game and start it. */
  can_run: boolean;
  /** This person may send voice and video now. */
  media_open: boolean;
  min_players: number;
  max_players: number;
  /** What the host chose for this game, when it has something to choose. */
  options?: TableOptions;
  /** The server's clock when this was sent. */
  now: string;
};

/** `testing`: it is for a version under test, and this person is not in the test. */
export type PlayCan = 'in' | 'join' | 'ask' | 'pending' | 'declined' | 'full' | 'testing' | 'friends_only' | 'closed';

export type PlayCard = {
  id: string;
  game: GameId;
  access: TableAccess;
  status: TableStatus;
  host_id: string;
  chat_id?: string;
  from_chat: boolean;
  people: PlayPerson[];
  max_people: number;
  can: PlayCan;
  friend: boolean;
  created_at: string;
};

/** The game of a table when it runs in a page (#770), as the table began with it. `channel` is of a version under test, and `by` who makes it. */
export type WebOfTable = { id: string; build: string; name: string; seats: number; channel?: 'beta' | 'dev'; by?: string };
/** A table for such a game. It never starts: whoever has a seat below its seats plays, and the others watch. */
export type WebTable = Omit<PlayTable, 'game' | 'match' | 'options'> & { game: string; web: WebOfTable };
export type WebTableCard = Omit<PlayCard, 'game'> & { game: string; web: WebOfTable };

export type PlayGame = {
  id: GameId;
  min_players: number;
  max_players: number;
  favorite: boolean;
  /** Playing or looking for someone now. */
  active: number;
  waiting: number;
};

/** A ranking is among my friends, or among everyone who agreed to be in it. */
export type RankScope = 'friends' | 'everyone';
/** Who sees me in rankings. */
export type RankShown = RankScope | 'nobody';

export type PlaySettings = {
  notify_friends: boolean;
  notify_anyone: boolean;
  strangers_ok: boolean;
  /** Absent on servers from before the ranking. */
  ranking?: RankShown;
};

export type PlayRanked = Pick<PlayPerson, 'user_id' | 'name' | 'username' | 'avatar'> & {
  place: number;
  points: number;
  played: number;
  won: number;
  drawn: number;
  /** Wins in a row, now and at best. */
  streak: number;
  best_streak: number;
};

export type PlayRanking = {
  game: GameId;
  scope: RankScope;
  /** Best first, a hundred at most. */
  people: PlayRanked[];
  /** Absent until the first game that counted. */
  me?: PlayRanked;
  total: number;
  shown: RankShown;
};

export type PlayHome = {
  games: PlayGame[];
  tables: (PlayCard | WebTableCard)[];
  settings: PlaySettings;
  /** The founders who play here. Absent when there is none. */
  founders?: string[];
  current?: string;
};

/** The game in a call (by its chat) or a live. */
export type PlayPlace = {
  kind: PlaceKind;
  id: string;
  can_run: boolean;
  can_sit: boolean;
  table: PlayTable | WebTable | null;
};

export type PlayMove = { type: string } & Record<string, unknown>;
export type PlayReportReason = 'nudity' | 'abuse' | 'minor' | 'cheating' | 'spam' | 'other';

const table = (id: string) => `/api/play/tables/${id}`;

/** The games this server offers. One an installed app cannot draw may be held back. */
export const offeredGames = () => api.get<{ games: string[] }>('/api/play/games');
export const playHome = () => api.get<PlayHome>('/api/play/home?web=1');
export const patchPlaySettings = (patch: Partial<PlaySettings>) =>
  api.patch<PlaySettings>('/api/play/settings', patch);
export const setPlayFavorite = (game: GameId, on: boolean) =>
  on ? api.put<void>(`/api/play/favorites/${game}`) : api.del<void>(`/api/play/favorites/${game}`);

export const getRanking = (game: GameId, scope: RankScope) =>
  api.get<PlayRanking>(`/api/play/ranking/${game}?scope=${scope}`);

export const openTable = (body: { game: GameId; access: TableAccess; chat_id?: string }) =>
  api.post<PlayTable>('/api/play/tables', body);
export const getTable = (id: string) => api.get<PlayTable>(table(id));
/** Of any table, also one of a game that runs in a page. */
export const getTableCard = (id: string) => api.get<PlayCard | WebTableCard>(`${table(id)}/card?web=1`);
export const patchTable = (id: string, patch: { game?: GameId; access?: TableAccess; options?: TableOptions; seats?: string[] }) =>
  api.patch<void>(table(id), patch);
export const joinTable = (id: string) =>
  api.post<{ requested: boolean; table?: PlayTable }>(`${table(id)}/join`);
export const leaveTable = (id: string) => api.post<void>(`${table(id)}/leave`);
export const heartbeatTable = (id: string) => api.post<{ version: number }>(`${table(id)}/heartbeat`);
/** Friends, by name. A chat is told by a message in it, not from here. */
export const inviteToTable = (id: string, userIds: string[]) =>
  api.post<void>(`${table(id)}/invite`, { user_ids: userIds });
export const startGame = (id: string) => api.post<void>(`${table(id)}/start`);
/** `signal` gives up on it. */
export const playMove = (id: string, move: PlayMove, signal?: AbortSignal) => api.post<void>(`${table(id)}/move`, move, { signal });
export const reactAtTable = (id: string, reaction: string) => api.post<void>(`${table(id)}/react`, { reaction });
export const tableMedia = (id: string) =>
  api.get<{ url: string; token: string; publish: boolean }>(`${table(id)}/media`);
/** The voice of a game that is played in the messages of a chat. */
export const chatVoice = (chat: string) => api.get<{ url: string; token: string; publish: boolean }>(`/api/play/chats/${encodeURIComponent(chat)}/voice`);
/** All of a game of chess so far, answered with the founder's move in it when it was his turn. */
export const playFounder = (name: string, game: { white: boolean; moves: string[] }) =>
  api.post<{ moves: string[]; match: PlayMatch; thought_ms: number }>(`/api/play/founders/${name}`, game);
export const answerRequest = (id: string, user: string, accept: boolean) =>
  api.post<void>(`${table(id)}/requests/${user}`, { accept });
export const setPersonMedia = (id: string, user: string, on: boolean) =>
  api.put<void>(`${table(id)}/people/${user}/media`, { on });
export const removePerson = (id: string, user: string) => api.del<void>(`${table(id)}/people/${user}`);
export const reportPerson = (id: string, user: string, reason: PlayReportReason, note = '') =>
  api.post<void>(`${table(id)}/report`, { user_id: user, reason, note });

export const placeGame = (kind: PlaceKind, id: string) => api.get<PlayPlace>(`/api/play/places/${kind}/${id}?web=1`);
/** `game`: one of ours, or `web:` and the id of one that runs in a page. */
/** `players`: who plays, this person among them. Left out, whoever comes first. A server from before does not look at it. */
export const openAtPlace = (kind: PlaceKind, id: string, game: string, build?: string, players?: string[]) =>
  api.post<PlayPlace>(`/api/play/places/${kind}/${id}?web=1`, { game, build, players });
/** Ends the game in a call or a live, for everyone in it. */
export const closeTable = (id: string) => api.del<void>(table(id));

/** Those of the games that run in a page too: this app says that it knows them (`web=1`). */
export const chatTables = (chatId: string) => api.get<{ tables: (PlayCard | WebTableCard)[] }>(`/api/play/chats/${chatId}?web=1`);
/** Sit at the chat's table for a game, or open one. `opened`: it was opened now, so the chat has yet to hear of it. */
export const meetInChat = (chatId: string, game: GameId, players?: string[]) =>
  api.post<PlayTable & { opened?: boolean }>(`/api/play/chats/${chatId}`, { game, players });

// ── tables of games that run in a page ──
const page = (id: string) => `web:${id}`;
export const isWebTable = (t: object | null | undefined): t is { web: WebOfTable } => typeof (t as { web?: { id?: unknown } } | null | undefined)?.web?.id === 'string';

/** `build`: the version on the screen, when it is not the one of the gallery. */
export const openWebTable = (body: { id: string; build?: string; access: TableAccess; chat_id?: string }) =>
  api.post<WebTable>('/api/play/tables', { game: page(body.id), build: body.build, access: body.access, chat_id: body.chat_id });
export const meetAtWebGame = (chatId: string, id: string, build?: string, players?: string[]) => api.post<WebTable & { opened?: boolean }>(`/api/play/chats/${chatId}`, { game: page(id), build, players });
/** Who plays at a table that is there. Nobody gives the seats to whoever comes. */
export const choosePlayers = (id: string, players: string[]) => api.put<void>(`${table(id)}/players`, { players });
export const getWebTable = (id: string) => api.get<WebTable>(`${table(id)}?web=1`);
export const getWebTableCard = (id: string) => api.get<WebTableCard>(`${table(id)}/card?web=1`);
/** `watch`: without wanting a seat. */
export const joinWebTable = (id: string, watch = false) => api.post<{ requested: boolean; table?: WebTable }>(`${table(id)}/join`, { watch });
/** Play or only watch, and to whom the seat goes. Without a name, to whoever has waited longest. */
export const changeSeat = (id: string, change: { play: boolean; to?: string }) => api.put<void>(`${table(id)}/seat`, change);
/** Where the moves go: a room of its own or, in a call or a live, the one that is open. */
export const tableWire = (id: string) => api.get<{ url?: string; token?: string; room?: string; place?: PlaceKind; seat: number | null }>(`${table(id)}/wire`);

/** Look for someone, or keep looking. Sent again every few seconds. */
export const findMatch = (game: GameId) =>
  api.post<{ table_id?: string; waiting: number }>('/api/play/match', { game });
/** Sat down with whoever wants to play the same version, or alone until somebody comes. */
export const findWebMatch = (id: string, build?: string) => api.post<{ table_id?: string }>('/api/play/match', { game: page(id), build });
export const stopMatching = () => api.del<void>('/api/play/match');
