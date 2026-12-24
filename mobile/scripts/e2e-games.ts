/**
 * The table games from end to end: real accounts, HTTP and the live socket,
 * against a server that is running. Nothing of it is mocked.
 *
 *   APP_ENV=dev make dev                       # in server/, on a database you can throw away
 *   bun scripts/e2e-games.ts [game…]           # API_URL, default http://localhost:8080
 *
 * It only knows what a phone knows: each person plays from the view sent to them.
 */
import assert from 'node:assert/strict';

import type { BurroView, FrenchCard, GameId, PlayMove, PlayTable } from '../data/api/play';

const API = process.env.API_URL ?? 'http://localhost:8080';

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

type Answer = { status: number; body: any };

class Person {
  id = '';
  token = '';
  socket?: WebSocket;
  /** The last table the socket brought, and how many it brought. */
  live?: PlayTable;
  heard = 0;
  private free = 0;
  private beat?: ReturnType<typeof setInterval>;
  constructor(readonly name: string) {}

  /** An account may write 300 times a minute, and this keeps under it. */
  private rest = () => sleep(Math.max(0, this.free - Date.now()));

  async call(method: string, path: string, body?: unknown): Promise<Answer> {
    if (method !== 'GET') await this.rest();
    return this.send(method, path, body);
  }

  private async send(method: string, path: string, body?: unknown): Promise<Answer> {
    if (method !== 'GET') this.free = Math.max(Date.now(), this.free) + 210;
    const res = await fetch(API + path, {
      method,
      headers: { 'content-type': 'application/json', ...(this.token ? { authorization: `Bearer ${this.token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  }

  async must(method: string, path: string, body?: unknown) {
    const { status, body: got } = await this.call(method, path, body);
    assert.ok(status < 300, `${this.name}: ${method} ${path} answered ${status} ${JSON.stringify(got)}`);
    return got;
  }

  async signUp() {
    const phone = `+2449${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;
    const { dev_code } = await this.must('POST', '/api/auth/start', { phone });
    assert.ok(dev_code, 'the server has to run with APP_ENV=dev');
    const { user, tokens } = await this.must('POST', '/api/auth/verify', { phone, code: dev_code, device: 'e2e', platform: 'android' });
    this.id = user.id;
    this.token = tokens.access_token;
  }

  async connect() {
    const socket = new WebSocket(`${API.replace(/^http/, 'ws')}/api/ws`, ['yo', `yo-bearer.${this.token}`]);
    socket.onmessage = (e) => {
      const { type, payload } = JSON.parse(String(e.data));
      if (type !== 'play.table') return;
      this.live = payload.table;
      this.heard++;
    };
    await new Promise<void>((ok, no) => {
      socket.onopen = () => ok();
      socket.onerror = socket.onclose = () => no(new Error(`${this.name}: no socket`));
    });
    this.socket = socket;
  }

  drop() {
    this.socket?.close();
    this.live = undefined;
  }

  /** Say every few seconds that they are still at the table, as the screen does; silent for long, they are taken out. */
  stay(id: string) {
    clearInterval(this.beat);
    this.beat = setInterval(() => void this.send('POST', `/api/play/tables/${id}/heartbeat`), 12_000);
  }

  async leave(id: string) {
    clearInterval(this.beat);
    await this.must('POST', `/api/play/tables/${id}/leave`);
  }

  /** What the server says now, asked for again. */
  async again(id: string) {
    this.live = await this.table(id);
    return this;
  }

  table = (id: string): Promise<PlayTable> => this.must('GET', `/api/play/tables/${id}`);
  move = (id: string, move: PlayMove) => this.call('POST', `/api/play/tables/${id}/move`, move);
  /** The same move twice at once, as a phone with a bad network does. */
  async twice(id: string, move: PlayMove) {
    await this.rest();
    return Promise.all([1, 2].map(() => this.send('POST', `/api/play/tables/${id}/move`, move)));
  }
}

const until = async (what: string, ok: () => boolean, ms = 5000) => {
  for (const end = Date.now() + ms; !ok(); await sleep(5)) assert.ok(Date.now() < end, `waited too long: ${what}`);
};
const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/** A table of `game` with everyone at it, and the doors tried on the way in. */
async function sitDown(people: Person[], stranger: Person, game: GameId): Promise<string> {
  const [host, second, ...rest] = people;
  const { id } = await host.must('POST', '/api/play/tables', { game, access: 'friends' });
  // Private: someone from outside only comes in invited.
  assert.notEqual((await stranger.call('GET', `/api/play/tables/${id}`)).status, 200, 'a stranger read a private table');
  await stranger.call('POST', `/api/play/tables/${id}/join`);
  assert.ok(!(await host.table(id)).people.some((p) => p.user_id === stranger.id), 'a stranger sat at a private table');
  // Public: whoever finds it sits.
  await host.must('PATCH', `/api/play/tables/${id}`, { access: 'open' });
  for (const p of [second, ...rest]) await p.must('POST', `/api/play/tables/${id}/join`);
  assert.equal((await host.table(id)).people.length, people.length);
  for (const p of people) p.stay(id);
  assert.notEqual((await second.call('POST', `/api/play/tables/${id}/start`)).status, 204, 'only the host starts');
  return id;
}

const start = async (people: Person[], id: string) => {
  const heard = people.map((p) => p.heard);
  await people[0].must('POST', `/api/play/tables/${id}/start`);
  await until('the game starts for everyone', () => people.every((p, i) => p.heard > heard[i] && p.live?.status === 'playing' && !p.live.match?.over));
};

// ── Burro ────────────────────────────────────────────────────────────────────

const burroOf = (p: Person) => p.live!.match!.view as BurroView;

/** What every phone was told, put side by side: 52 cards, once each, and nobody told what is not theirs. */
function checkBurro(people: Person[]) {
  const views = people.map(burroOf);
  const seen = new Set<number>();
  const count = (cards: readonly FrenchCard[]) => {
    for (const c of cards) {
      assert.ok(!seen.has(c.id), `the card ${c.id} is in two places`);
      seen.add(c.id);
    }
  };
  count(views[0].trick.map((t) => t.card));
  views.forEach((v, i) => {
    assert.deepEqual({ ...v, hand: 0, playable: 0, can_draw: 0, can_give: 0 }, { ...views[0], hand: 0, playable: 0, can_draw: 0, can_give: 0 }, 'two phones see two tables');
    count(v.hand);
    const seat = v.seats.find((s) => s.user_id === people[i].id)!;
    assert.equal(v.hand.length, seat.cards);
    for (const s of v.seats) assert.deepEqual(Object.keys(s).sort(), ['cards', 'gone', 'place', 'user_id'], 'a seat says more than it should');
    assert.equal(typeof v.stock, 'number', 'the stock is a number, never its cards');
    assert.equal(typeof v.discard, 'number');
  });
  assert.equal(seen.size + views[0].stock + views[0].discard, 52);
}

/** One game to its end. Says what happened in it. */
async function playBurro(people: Person[], id: string, seen: Set<string>) {
  for (let step = 0; ; step++) {
    assert.ok(step < 2000, 'a game with no end');
    const ply = burroOf(people[0]).ply;
    await until('everyone at the same turn', () => people.every((p) => burroOf(p).ply === ply && p.live!.version === people[0].live!.version));
    checkBurro(people);
    const { match } = people[0].live!;
    if (match!.over) return match!;

    const who = people.find((p) => p.id === match!.turn)!;
    const others = people.filter((p) => p !== who);
    let v = burroOf(who);

    // Now and then the phone loses the network on its own turn, and comes back.
    if (step % 9 === 4 || (v.phase === 'give' && !seen.has('back during the give'))) {
      who.drop();
      await who.connect();
      who.live = await who.table(id);
      assert.deepEqual(burroOf(who), v, 'back to a different table');
      seen.add(v.phase === 'give' ? 'back during the give' : 'back during a turn');
      v = burroOf(who);
    }

    // Everyone else tries their luck.
    if (step % 13 === 0) {
      const cheat = pick(others);
      const theirs = burroOf(cheat);
      assert.equal(theirs.playable.length, 0, 'moves shown to someone whose turn it is not');
      for (const move of [{ type: 'play', card: theirs.hand[0]?.id ?? 0, ply }, { type: 'draw', ply }, { type: 'give', to: 'left', ply }])
        assert.ok((await cheat.move(id, move)).status >= 400, `${move.type} out of turn went through`);
      const wrong = v.phase === 'follow' && v.hand.find((c) => c.suit !== v.suit);
      if (wrong) {
        assert.ok((await who.move(id, { type: 'play', card: wrong.id, ply })).status >= 400, 'another suit went through');
        seen.add('another suit refused');
      }
      const elsewhere = Array.from({ length: 52 }, (_, i) => i).find((i) => !v.hand.some((c) => c.id === i))!;
      assert.ok((await who.move(id, { type: 'play', card: elsewhere, ply })).status >= 400, 'a card they do not hold went through');
      if (v.playable.length && v.phase === 'follow') assert.ok((await who.move(id, { type: 'draw', ply })).status >= 400, 'drew with a card to play');
    }

    const heard = people.map((p) => p.heard);
    let move: PlayMove;
    let next: string | undefined;
    if (v.can_give) {
      const to = seen.has('give left') ? 'right' : 'left';
      move = { type: 'give', to, ply };
      next = v[to];
      seen.add(`give ${to}`);
      if (v.seats.some((s) => s.place && s.user_id !== who.id)) seen.add('give past someone who is out');
    } else if (v.can_draw) {
      move = { type: 'draw', ply };
      seen.add('draw');
    } else move = { type: 'play', card: pick(v.playable), ply };

    // The same move twice at the same time counts once.
    const answers = step % 6 === 0 ? await who.twice(id, move) : [await who.move(id, move)];
    assert.ok(answers.every((a) => a.status < 300), `${move.type}: ${JSON.stringify(answers)}`);
    await until('everyone hears of it', () => people.every((p, i) => p.heard > heard[i] && burroOf(p).ply > ply));
    const now = burroOf(who);
    assert.equal(now.ply, ply + 1, 'a move sent twice was counted twice');
    if (move.type === 'play') assert.equal(now.hand.length, v.hand.length - 1);
    if (move.type === 'draw') assert.ok(now.hand.length > v.hand.length || now.phase === 'stuck');
    if (now.event.shuffled) seen.add('stock shuffled again');
    if (next && !who.live!.match!.over) assert.equal(who.live!.match!.turn, next, 'the lead went to someone else');
    // Once more, late: nothing happens. Another card for that same turn is refused.
    if (step % 11 === 0 && move.type === 'play' && !who.live!.match!.over) {
      assert.ok((await who.move(id, move)).status < 300);
      const other = v.hand.find((c) => c.id !== move.card);
      if (other) assert.equal((await who.move(id, { ...move, card: other.id })).status, 409);
      assert.equal(burroOf(await who.again(id)).ply, ply + 1);
    }
  }
}

async function burro() {
  const people = crowd.slice(0, 4);
  assert.ok((await people[0].must('GET', '/api/play/games')).games.includes('burro'));

  const id = await sitDown(people, stranger, 'burro');
  assert.equal((await people[0].call('PATCH', `/api/play/tables/${id}`, { options: { hand: 40 } })).status, 400);
  await people[0].must('PATCH', `/api/play/tables/${id}`, { options: { hand: 3 } });

  const wanted = ['give left', 'give right', 'give past someone who is out', 'back during a turn', 'back during the give', 'draw', 'stock shuffled again', 'another suit refused', 'finished', 'stopped with no card to draw'];
  const seen = new Set<string>();
  let games = 0;
  while (!wanted.every((w) => seen.has(w))) {
    assert.ok(++games <= 150, `not seen in 150 games: ${wanted.filter((w) => !seen.has(w))}`);
    await start(people, id); // The second time on, this is a rematch.
    if (games === 1) assert.ok(people.every((p) => burroOf(p).hand.length === 3));
    const { view, winner, reason } = await playBurro(people, id, seen);
    if (process.env.VERBOSE) console.log(games, reason, [...seen].join(', '));
    const v = view as BurroView;
    if (reason === 'win') {
      seen.add('finished');
      assert.equal(new Set(v.standings).size, people.length);
      assert.equal(v.standings![0], winner);
      assert.equal(v.standings!.at(-1), v.burro);
      assert.ok(v.seats.every((s) => (s.user_id === v.burro) === (s.place === 0)));
    } else {
      assert.equal(reason, 'no_card');
      assert.ok(!winner && !v.burro, 'somebody lost a game that just stopped');
      seen.add('stopped with no card to draw');
    }
  }

  // Leaving in the middle: the cards go, the game goes on, and alone there is no Burro.
  await start(people, id);
  const [a, b, c, d] = people;
  await b.leave(id);
  await until('B is out', () => burroOf(a).seats.find((s) => s.user_id === b.id)!.gone);
  assert.ok(!a.live!.match!.over);
  for (const p of [c, d]) await p.leave(id);
  await until('alone', () => !!a.live!.match!.over);
  assert.ok(!burroOf(a).burro);
  await a.leave(id);
  return `${games} games, ${[...seen].join(', ')}`;
}

// ── the others: nothing of theirs changed ────────────────────────────────────

/** Two people, moves at random from what the server says is legal, to the end or a good way in. */
async function duel(game: 'chess' | 'checkers' | 'connect4' | 'uno') {
  const people = crowd.slice(0, 2);
  const id = await sitDown(people, stranger, game as GameId);
  await start(people, id);
  let moves = 0;
  while (!people[0].live!.match!.over && moves < 120) {
    const who = people.find((p) => p.id === people[0].live!.match!.turn)!;
    who.live = await who.table(id);
    if (who.live.match!.over || who.live.match!.turn !== who.id) continue;
    const v = who.live.match!.view as any;
    const move: PlayMove =
      game === 'chess' ? pick(Object.entries(v.legal as Record<string, number[]>).flatMap(([from, to]) => to.map((t) => ({ type: 'move', from: Number(from), to: t, ...(/p/i.test(v.board[Number(from)]) && (t < 8 || t > 55) ? { promo: 'q' } : {}) }))))
      : game === 'checkers' ? { type: 'move', path: pick(v.legal as { path: number[] }[]).path }
      : game === 'connect4' ? { type: 'drop', col: pick(v.legal as number[]) }
      : v.playable.length ? { type: 'play', card: pick(v.playable as number[]), color: 'r' }
      : v.can_draw ? { type: 'draw' } : { type: 'pass' };
    const heard = people.map((p) => p.heard);
    const got = await who.move(id, move);
    assert.ok(got.status < 300, `${game} ${JSON.stringify(move)}: ${got.status} ${JSON.stringify(got.body)}`);
    await until('both hear of it', () => people.every((p, i) => p.heard > heard[i]));
    moves++;
  }
  const { over, reason } = people[0].live!.match!;
  for (const p of people) await p.leave(id);
  return `${moves} moves, ${over ? `ended by ${reason}` : 'still going'}`;
}

const GAMES: Record<string, () => Promise<string>> = {
  burro,
  chess: () => duel('chess'),
  checkers: () => duel('checkers'),
  connect4: () => duel('connect4'),
  uno: () => duel('uno'),
};

// An address may ask for ten codes in ten minutes, so everyone plays everything.
const crowd = ['A', 'B', 'C', 'D', 'E', 'F'].map((name) => new Person(name));
const stranger = new Person('stranger');
for (const p of [...crowd, stranger]) await p.signUp();
await Promise.all(crowd.map((p) => p.connect()));
// Playing with people they do not know is something each says yes to first.
for (const p of crowd) await p.must('PATCH', '/api/play/settings', { strangers_ok: true });

const asked = process.argv.slice(2);
for (const game of asked.length ? asked : Object.keys(GAMES)) {
  const from = Date.now();
  console.log(`${game}: ${await GAMES[game]()} (${((Date.now() - from) / 1000).toFixed(1)} s)`);
}
process.exit(0);
