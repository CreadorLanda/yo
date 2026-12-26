import { afterEach, expect, mock, test } from 'bun:test';

/** LiveKit, as far as this goes: what the app hears of it, and who it lets send. */
class Room {
  hears: Record<string, (what?: unknown) => void> = {};
  remoteParticipants = new Map();
  localParticipant = { permissions: { canPublishData: true } };
  constructor() {
    rooms.push(this);
  }
  on(event: string, f: (what?: unknown) => void) {
    this.hears[event] = f;
    return this;
  }
  off() {
    return this;
  }
  async connect() {}
  async disconnect() {}
}
const rooms: Room[] = [];
class ApiError extends Error {
  constructor(public status: number, code: string) {
    super(code);
  }
}
let wire: () => object;
mock.module('livekit-client', () => ({ Room, RoomEvent: new Proxy({}, { get: (_, k) => String(k) }), DisconnectReason: { DUPLICATE_IDENTITY: 2, PARTICIPANT_REMOVED: 4 } }));
mock.module('../data/play-audio', () => ({}));
mock.module('react-native', () => ({ AppState: { addEventListener: () => ({ remove() {} }) } }));
mock.module('../data/api/client', () => ({ ApiError }));
mock.module('../data/api/play', () => ({ tableWire: async () => wire() }));
mock.module('../data/connection', () => ({ connection: { online: true, subscribe: () => () => {} } }));
const { ownLine } = await import('../data/web-games/line');

const open = () => {
  const said: string[] = [];
  wire = () => ({ url: 'x', token: 'y' });
  const line = ownLine('t', { open: () => said.push('open'), fell: () => said.push('fell'), came() {}, went() {}, heard() {}, lost: (why) => said.push(why) });
  return { said, line };
};
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
afterEach(() => void (rooms.length = 0));

test('the seat was not kept while there was no network, and nobody is said to have taken them out', async () => {
  const { said } = open();
  await wait(5);
  wire = () => {
    throw new ApiError(404, 'not_at_table');
  };
  rooms[0].hears.Disconnected(1);
  await wait(400);
  expect(said).toEqual(['open', 'fell', 'lost']);
});

test('taken out, that is what is said', async () => {
  const { said } = open();
  await wait(5);
  wire = () => {
    throw new ApiError(404, 'not_at_table');
  };
  rooms[0].hears.Disconnected(4);
  await wait(400);
  expect(said).toEqual(['open', 'fell', 'removed']);
});

test('it says whether this phone may send', async () => {
  const { line } = open();
  await wait(5);
  expect(line.maySend()).toBe(true);
  rooms[0].localParticipant.permissions.canPublishData = false;
  expect(line.maySend()).toBe(false);
  line.close();
});
