import { GAME_IDS, type MAKA } from '@/data/play-model';

import { api } from './client';

/**
 * Game tables: a video room with a game in the middle.
 *
 * The server holds the game and judges every move. What arrives here is this
 * person's view of it, with the moves they may make, so no screen carries a
 * copy of the rules and nobody's hand is ever on someone else's phone.
 */

export type GameId = typeof MAKA | 'chess' | 'checkers' | 'connect4' | 'life';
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
  auto?: boolean;
};
export type MakaView = {
  seats: { user_id: string; cards: number; called: boolean }[];
  hand: MakaCard[];
  playable: number[];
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
  view: MakaView | ChessView | CheckersView | Connect4View | LifeView;
  turn?: string;
  turn_started_at?: string;
  turn_deadline?: string;
  over: boolean;
  winner?: string;
  reason?: string;
};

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
  /** Filled for the host alone. */
  requests: PlayAsker[];
  match?: PlayMatch;
  /** This person may choose the game and start it. */
  can_run: boolean;
  /** This person may send voice and video now. */
  media_open: boolean;
  min_players: number;
  max_players: number;
  /** The server's clock when this was sent. */
  now: string;
};

export type PlayCan = 'in' | 'join' | 'ask' | 'pending' | 'declined' | 'full' | 'friends_only' | 'closed';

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

export type PlayGame = {
  id: GameId;
  min_players: number;
  max_players: number;
  favorite: boolean;
  /** Playing or looking for someone now. */
  active: number;
  waiting: number;
};

export type PlaySettings = { notify_friends: boolean; notify_anyone: boolean; strangers_ok: boolean };

export type PlayHome = {
  games: PlayGame[];
  tables: PlayCard[];
  settings: PlaySettings;
  current?: string;
};

/** The game in a call (by its chat) or a live. */
export type PlayPlace = {
  kind: PlaceKind;
  id: string;
  can_run: boolean;
  can_sit: boolean;
  table: PlayTable | null;
};

export type PlayMove = { type: string } & Record<string, unknown>;
export type PlayReportReason = 'nudity' | 'abuse' | 'minor' | 'cheating' | 'spam' | 'other';

const table = (id: string) => `/api/play/tables/${id}`;

/** The games this app can draw: the server lists no newer ones to an app that does not say so. */
const KNOWN = `games=${GAME_IDS.join(',')}`;

export const playHome = () => api.get<PlayHome>(`/api/play/home?${KNOWN}`);
export const patchPlaySettings = (patch: Partial<PlaySettings>) =>
  api.patch<PlaySettings>('/api/play/settings', patch);
export const setPlayFavorite = (game: GameId, on: boolean) =>
  on ? api.put<void>(`/api/play/favorites/${game}`) : api.del<void>(`/api/play/favorites/${game}`);

export const openTable = (body: { game: GameId; access: TableAccess; chat_id?: string }) =>
  api.post<PlayTable>('/api/play/tables', body);
export const getTable = (id: string) => api.get<PlayTable>(table(id));
export const getTableCard = (id: string) => api.get<PlayCard>(`${table(id)}/card`);
export const patchTable = (id: string, patch: { game?: GameId; access?: TableAccess }) =>
  api.patch<void>(table(id), patch);
export const joinTable = (id: string) =>
  api.post<{ requested: boolean; table?: PlayTable }>(`${table(id)}/join`);
export const leaveTable = (id: string) => api.post<void>(`${table(id)}/leave`);
export const heartbeatTable = (id: string) => api.post<{ version: number }>(`${table(id)}/heartbeat`);
/** Friends, by name. A chat is told by a message in it, not from here. */
export const inviteToTable = (id: string, userIds: string[]) =>
  api.post<void>(`${table(id)}/invite`, { user_ids: userIds });
export const startGame = (id: string) => api.post<void>(`${table(id)}/start`);
export const playMove = (id: string, move: PlayMove) => api.post<void>(`${table(id)}/move`, move);
export const reactAtTable = (id: string, reaction: string) => api.post<void>(`${table(id)}/react`, { reaction });
export const tableMedia = (id: string) =>
  api.get<{ url: string; token: string; publish: boolean }>(`${table(id)}/media`);
export const answerRequest = (id: string, user: string, accept: boolean) =>
  api.post<void>(`${table(id)}/requests/${user}`, { accept });
export const setPersonMedia = (id: string, user: string, on: boolean) =>
  api.put<void>(`${table(id)}/people/${user}/media`, { on });
export const removePerson = (id: string, user: string) => api.del<void>(`${table(id)}/people/${user}`);
export const reportPerson = (id: string, user: string, reason: PlayReportReason, note = '') =>
  api.post<void>(`${table(id)}/report`, { user_id: user, reason, note });

export const placeGame = (kind: PlaceKind, id: string) => api.get<PlayPlace>(`/api/play/places/${kind}/${id}`);
export const openAtPlace = (kind: PlaceKind, id: string, game: GameId) =>
  api.post<PlayPlace>(`/api/play/places/${kind}/${id}`, { game });
/** Ends the game in a call or a live, for everyone in it. */
export const closeTable = (id: string) => api.del<void>(table(id));

export const chatTables = (chatId: string) => api.get<{ tables: PlayCard[] }>(`/api/play/chats/${chatId}?${KNOWN}`);
/** Sit at the chat's table for a game, or open one. `opened`: it was opened now, so the chat has yet to hear of it. */
export const meetInChat = (chatId: string, game: GameId) =>
  api.post<PlayTable & { opened?: boolean }>(`/api/play/chats/${chatId}`, { game });

/** Look for someone, or keep looking. Sent again every few seconds. */
export const findMatch = (game: GameId) =>
  api.post<{ table_id?: string; waiting: number }>('/api/play/match', { game });
export const stopMatching = () => api.del<void>('/api/play/match');
