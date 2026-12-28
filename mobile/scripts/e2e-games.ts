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

import type { BurroView, FrenchCard, GameId, IrritesView, LudoView, PlayMove, PlayTable, SuecaView } from '../data/api/play';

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
    assert.deepEqual({ ...v, hand: 0, playable: 0, can_draw: 0, must_take: 0, can_give: 0 }, { ...views[0], hand: 0, playable: 0, can_draw: 0, must_take: 0, can_give: 0 }, 'two phones see two tables');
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
      seen.add(v.must_take ? 'nothing left to draw' : 'draw');
    } else move = { type: 'play', card: pick(v.playable), ply };

    // The same move twice at the same time counts once.
    const answers = step % 6 === 0 ? await who.twice(id, move) : [await who.move(id, move)];
    assert.ok(answers.every((a) => a.status < 300), `${move.type}: ${JSON.stringify(answers)}`);
    await until('everyone hears of it', () => people.every((p, i) => p.heard > heard[i] && burroOf(p).ply > ply));
    const now = burroOf(who);
    assert.equal(now.ply, ply + 1, 'a move sent twice was counted twice');
    if (move.type === 'play') assert.equal(now.hand.length, v.hand.length - 1);
    if (move.type === 'draw') assert.ok(now.hand.length > v.hand.length);
    if (now.event.kind === 'take') {
      seen.add('the table taken');
      const held = now.hand.map((c) => c.id);
      assert.ok(v.trick.every((p) => held.includes(p.card.id)), 'a card of the table is not in the hand of whoever took it');
      assert.equal(now.hand.length, v.hand.length + (now.event.count ?? 0) + v.trick.length);
      assert.equal(now.last_trick!.taker, who.id);
      assert.ok(!now.trick.length && now.phase !== 'follow');
    } else if (v.must_take) assert.fail('there was nothing to draw, and yet the table was not taken');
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

  const wanted = ['give left', 'give right', 'give past someone who is out', 'back during a turn', 'back during the give', 'draw', 'stock shuffled again', 'another suit refused', 'finished', 'the table taken', 'nothing left to draw'];
  const seen = new Set<string>();
  let games = 0;
  while (!wanted.every((w) => seen.has(w))) {
    assert.ok(++games <= 150, `not seen in 150 games: ${wanted.filter((w) => !seen.has(w))}`);
    await start(people, id); // The second time on, this is a rematch.
    if (games === 1) assert.ok(people.every((p) => burroOf(p).hand.length === 3));
    const { view, winner, reason } = await playBurro(people, id, seen);
    if (process.env.VERBOSE) console.log(games, reason, [...seen].join(', '));
    const v = view as BurroView;
    assert.equal(reason, 'win');
    seen.add('finished');
    assert.equal(new Set(v.standings).size, people.length);
    assert.equal(v.standings![0], winner);
    assert.equal(v.standings!.at(-1), v.burro);
    assert.ok(v.seats.every((s) => (s.user_id === v.burro) === (s.place === 0)));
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

// ── Sueca ────────────────────────────────────────────────────────────────────

const suecaOf = (p: Person) => p.live!.match!.view as SuecaView;

/** Every phone shows the same table, and no card is anywhere it should not be. */
function checkSueca(people: Person[]) {
  const views = people.map(suecaOf);
  const mine = { hand: 0, playable: 0, can_next: 0, can_back: 0 };
  const held = new Set<number>();
  views.forEach((v, i) => {
    assert.deepEqual({ ...v, ...mine }, { ...views[0], ...mine }, 'two phones see two tables');
    const seat = v.seats.find((s) => s.user_id === people[i].id);
    assert.equal(v.hand.length, seat?.cards ?? 0);
    for (const c of [...v.hand, ...(i ? [] : v.trick.map((t) => t.card))]) {
      assert.ok(!held.has(c.id), `the card ${c.id} is in two places`);
      held.add(c.id);
    }
    for (const s of v.seats) assert.deepEqual(Object.keys(s).sort(), ['away', 'cards', 'user_id'], 'a seat says more than it should');
  });
}

/** Plays until `there`. Whoever is up plays any card the server allows; now and then someone tries what is not. */
async function playSueca(people: Person[], id: string, seen: Set<string>, there: () => boolean) {
  for (let step = 0; !there(); step++) {
    assert.ok(step < 3000, 'a match with no end');
    const here = people.filter((p) => p.live);
    await until('everyone at the same turn', () => here.every((p) => p.live!.version === here[0].live!.version));
    checkSueca(here);
    if (there()) return;
    const v0 = suecaOf(here[0]);
    const { turn } = here[0].live!.match!;
    const heard = here.map((p) => p.heard);
    const news = () => until('everyone hears of it', () => here.every((p, i) => p.heard > heard[i]), 20_000);
    if (v0.phase === 'count') {
      const r = v0.result!;
      assert.equal(r.points[0] + r.points[1], 120, 'a hand has 120 points');
      assert.equal(r.tricks[0] + r.tricks[1], 10);
      seen.add(r.pair < 0 ? 'a tie' : r.games === 4 ? 'all the tricks' : r.games >= 2 ? 'more than one game' : 'one game');
      if (r.shown) seen.add('cards shown');
      const who = pick(here.filter((p) => suecaOf(p).can_next));
      const answers = await who.twice(id, { type: 'next', ply: v0.ply });
      assert.ok(answers.every((a) => a.status < 300), JSON.stringify(answers));
      await news();
      continue;
    }
    const who = here.find((p) => p.id === turn);
    if (!who) { await news(); continue; } // Not here: the table plays for them.
    const v = suecaOf(who);
    if (step % 13 === 0) {
      const cheat = pick(here.filter((p) => p !== who && suecaOf(p).hand.length > 0));
      if (cheat) {
        assert.equal(suecaOf(cheat).playable.length, 0);
        assert.ok((await cheat.move(id, { type: 'play', card: suecaOf(cheat).hand[0].id, ply: v.ply })).status >= 400, 'played out of turn');
      }
      const no = v.hand.find((c) => !v.playable.includes(c.id));
      if (no) {
        assert.ok((await who.move(id, { type: 'play', card: no.id, ply: v.ply })).status >= 400, 'did not follow suit');
        seen.add('not following refused');
      }
    }
    if (step % 17 === 5) {
      who.drop();
      await who.connect();
      who.live = await who.table(id);
      assert.deepEqual(suecaOf(who), v, 'back to a different table');
      seen.add('back during a turn');
    }
    const move = { type: 'play', card: pick(v.playable), ply: v.ply };
    const answers = step % 6 === 0 ? await who.twice(id, move) : [await who.move(id, move)];
    assert.ok(answers.every((a) => a.status < 300), JSON.stringify(answers));
    await news();
  }
}

async function sueca() {
  const people = crowd.slice(0, 4);
  const [a, b, c, d] = people;
  const waits = crowd[4];
  const id = await sitDown(people, stranger, 'sueca');
  assert.equal((await b.call('POST', '/api/play/match', { game: 'sueca' })).status, 400, 'two strangers are not four');
  await a.table(id).then((t) => assert.equal(t.people.length, 4));
  await a.must('PATCH', `/api/play/tables/${id}`, { options: { short: true, points: true } });
  // Pairs: b plays with a from now on.
  await a.must('PATCH', `/api/play/tables/${id}`, { seats: [a.id, c.id, b.id, d.id] });
  assert.equal((await b.call('PATCH', `/api/play/tables/${id}`, { seats: people.map((p) => p.id) })).status, 403);

  const seen = new Set<string>();
  const over = () => !!a.live!.match!.over;
  let matches = 0;
  for (; matches < 3 || !['not following refused', 'back during a turn', 'cards shown'].every((w) => seen.has(w)); matches++) {
    assert.ok(matches < 30, `not seen in 30 matches: ${[...seen]}`);
    await start(people, id);
    assert.deepEqual(suecaOf(a).seats.map((s) => s.user_id), [a.id, c.id, b.id, d.id]);
    await playSueca(people, id, seen, over);
    const { winners, view } = a.live!.match!;
    const v = view as SuecaView;
    assert.ok([[a.id, b.id], [c.id, d.id]].some((pair) => pair.every((p) => winners!.includes(p))), 'the winners are not a pair');
    assert.ok(Math.max(...v.games) >= 2 && Math.min(...v.games) < 2);
  }

  // Someone leaves and comes back for their cards.
  await start(people, id);
  await playSueca(people, id, seen, () => suecaOf(a).hand.length === 7);
  const before = suecaOf(await c.again(id)).hand;
  await c.leave(id);
  c.live = undefined;
  await until('C is away', () => suecaOf(a).seats[1].away);
  await c.must('POST', `/api/play/tables/${id}/join`);
  await c.again(id);
  c.stay(id);
  assert.ok(suecaOf(c).hand.every((x) => before.some((y) => y.id === x.id)), 'other cards on coming back');
  assert.ok(!suecaOf(c).seats[1].away);

  // For good: the hand goes on without them, the match waits, and a fifth takes the seat with the games as they were.
  await c.leave(id);
  c.live = undefined;
  await playSueca([a, b, d], id, seen, () => over() || a.live!.status === 'lobby');
  let note = 'the match ended first';
  if (!over()) {
    const games = suecaOf(a).games;
    assert.equal(suecaOf(a).phase, 'wait');
    await waits.must('POST', `/api/play/tables/${id}/join`);
    await waits.again(id);
    waits.stay(id);
    assert.equal(waits.live!.status, 'playing');
    assert.deepEqual(suecaOf(waits).games, games);
    assert.equal(suecaOf(waits).seats[1].user_id, waits.id);
    await until('the others hear of it', () => a.live!.status === 'playing');
    await playSueca([a, waits, b, d], id, seen, over);
    note = 'waited for a fourth and went on';
    await waits.leave(id);
  }
  for (const p of [d, b, a]) await p.leave(id);
  return `${matches + 1} matches, ${note}, ${[...seen].join(', ')}`;
}

// ── Ludo ─────────────────────────────────────────────────────────────────────

const ludoOf = (p: Person) => p.live!.match!.view as LudoView;
const LUDO_IN = 56;

/** The board after a move, against the one before: only what the rules allow has changed. */
function checkLudo(before: LudoView, after: LudoView) {
  const e = after.event;
  const at = (v: LudoView) => new Map<string, number>(v.seats.flatMap((s) => s.pieces.map((n, i) => [`${s.user_id} ${i}`, n])));
  const [was, is] = [at(before), at(after)];
  const changed = [...is].filter(([k, n]) => was.get(k) !== n).map(([k]) => k);
  const told = e.piece === undefined ? [] : [`${e.by} ${e.piece}`, ...(e.sent ?? []).map((s) => `${s.by} ${s.piece}`)];
  assert.deepEqual(changed.sort(), told.sort(), 'pieces moved that nobody was told of');
  if (e.piece === undefined) return;
  assert.equal(was.get(told.find((k) => k === `${e.by} ${e.piece}`)!), e.from);
  assert.equal(is.get(`${e.by} ${e.piece}`), e.to);
  assert.equal(e.to, e.from < 0 ? 0 : e.from + e.die!, 'a piece went as far as the die did not say');
  assert.ok(e.from >= 0 || e.die === 6, 'out without a six');
  assert.ok(e.to <= LUDO_IN);
  for (const s of e.sent ?? []) {
    assert.equal(is.get(`${s.by} ${s.piece}`), -1);
    assert.notEqual(s.by, e.by, 'sent their own piece home');
  }
}

/** One game to its end. */
async function playLudo(people: Person[], id: string, seen: Set<string>, stop = () => false) {
  for (let step = 0; ; step++) {
    assert.ok(step < 4000, 'a game with no end');
    const ply = ludoOf(people[0]).ply;
    await until('everyone at the same turn', () => people.every((p) => ludoOf(p).ply === ply && p.live!.version === people[0].live!.version));
    const v = ludoOf(people[0]);
    for (const p of people) assert.deepEqual({ ...ludoOf(p), can_roll: 0, movable: 0 }, { ...v, can_roll: 0, movable: 0 }, 'two phones see two boards');
    const { match } = people[0].live!;
    if (match!.over || stop()) return;

    const who = people.find((p) => p.id === match!.turn)!;
    if (step % 11 === 5) {
      const same = ludoOf(who);
      who.drop();
      await who.connect();
      who.live = await who.table(id);
      assert.deepEqual(ludoOf(who), same, 'back to a different table');
      seen.add(`back during a ${same.phase}`);
    }
    const mine = ludoOf(who);
    assert.equal(mine.can_roll, mine.phase === 'roll');
    if (step % 17 === 0) {
      const cheat = pick(people.filter((p) => p !== who));
      assert.ok(!ludoOf(cheat).can_roll && !ludoOf(cheat).movable.length);
      for (const move of [{ type: 'roll', ply }, { type: 'move', piece: 0, ply }]) assert.ok((await cheat.move(id, move)).status >= 400, `${move.type} out of turn went through`);
      if (mine.phase === 'move') {
        assert.ok((await who.move(id, { type: 'roll', ply })).status >= 400, 'threw again instead of moving');
        const not = [0, 1, 2, 3].find((i) => !mine.movable.includes(i));
        if (not !== undefined) assert.ok((await who.move(id, { type: 'move', piece: not, ply })).status >= 400, 'a piece that may not go went');
        seen.add('refused while choosing');
      }
      // An old throw is refused, or known as the one already made. Either way nothing falls.
      await who.move(id, { type: 'roll', ply: ply - 1 });
      assert.equal(((await who.table(id)).match!.view as LudoView).ply, ply, 'an old throw went through');
    }
    // Nobody says what falls: a die sent along changes nothing.
    const move: PlayMove = mine.phase === 'move' ? { type: 'move', piece: pick(mine.movable), ply } : { type: 'roll', ply, die: 6 };
    const heard = people.map((p) => p.heard);
    const answers = step % 7 === 3 ? await who.twice(id, move) : [await who.move(id, move)];
    assert.ok(answers.every((g) => g.status < 300), `${JSON.stringify(move)}: ${JSON.stringify(answers)}`);
    await until('everyone hears of it', () => people.every((p, i) => p.heard > heard[i]));
    await until('the table moved on', () => ludoOf(who).event.seq > v.event.seq);
    const next = ludoOf(who);
    assert.equal(next.event.seq, v.event.seq + 1, 'a move sent twice was counted twice');
    checkLudo(v, next);
    if (next.event.die) seen.add(`a ${next.event.die}`);
    if (next.event.sent?.length) seen.add('sent home');
    if (next.event.lost) seen.add('three sixes');
  }
}

async function ludo() {
  const people = crowd.slice(0, 4);
  const id = await sitDown(people, stranger, 'ludo');
  assert.equal((await people[1].call('PATCH', `/api/play/tables/${id}`, { options: { short: true, blocks: true } })).status, 403, 'only the host chooses');
  await people[0].must('PATCH', `/api/play/tables/${id}`, { options: { short: true, blocks: true } });
  const seen = new Set<string>();
  let games = 0;
  for (; games < 2 || !['back during a roll', 'back during a move', 'refused while choosing', 'sent home', 'a 6'].every((w) => seen.has(w)); games++) {
    assert.ok(games < 12, `not seen in 12 games: ${[...seen]}`);
    await start(people, id);
    assert.ok(ludoOf(people[0]).seats.every((s) => s.pieces.length === 2 && s.pieces.every((n) => n === -1)));
    await playLudo(people, id, seen);
    const { winner, reason } = people[0].live!.match!;
    const v = ludoOf(people[0]);
    assert.equal(reason, 'win');
    assert.equal(v.standings![0], winner);
    assert.deepEqual([...v.standings!].sort(), people.map((p) => p.id).sort());
    assert.ok(v.seats.find((s) => s.user_id === winner)!.pieces.every((n) => n === LUDO_IN));
  }
  // Whoever leaves takes their pieces off the board, and the others play on; alone, whoever stays wins.
  await start(people, id);
  let turns = 0;
  await playLudo(people, id, seen, () => turns++ === 20);
  const [a, b, c, d] = people;
  await c.leave(id);
  await until('C is gone', () => ludoOf(a).seats[2].gone);
  assert.ok(ludoOf(a).seats[2].pieces.every((n) => n === -1));
  turns = 0;
  await playLudo([a, b, d], id, seen, () => turns++ === 12);
  await b.leave(id);
  await d.leave(id);
  await until('A is alone', () => !!a.live!.match!.over);
  assert.equal(a.live!.match!.reason, 'left');
  assert.equal(a.live!.match!.winner, a.id);
  await a.leave(id);
  return `${games + 1} games, ${[...seen].sort().join(', ')}`;
}

// ── Não te irrites ───────────────────────────────────────────────────────────

const irritesOf = (p: Person) => p.live!.match!.view as IrritesView;

/** Whole games, moves at random from what the server says there is, and every phone with the same board. */
async function irrites() {
  const people = crowd.slice(0, 4);
  const id = await sitDown(people, stranger, 'irrites');
  const seen = new Set<string>();
  for (let games = 1; ; games++) {
    assert.ok(games < 12, `not seen in 12 games: ${[...seen]}`);
    await start(people, id);
    for (let step = 0; ; step++) {
      assert.ok(step < 4000, 'a game with no end');
      const { ply } = irritesOf(people[0]);
      await until('everyone at the same turn', () => people.every((p) => irritesOf(p).ply === ply && p.live!.version === people[0].live!.version));
      const v = irritesOf(people[0]);
      for (const p of people) assert.deepEqual({ ...irritesOf(p), can_roll: 0, moves: 0 }, { ...v, can_roll: 0, moves: 0 }, 'two phones see two boards');
      const { match } = people[0].live!;
      if (match!.over) break;
      const who = people.find((p) => p.id === match!.turn)!;
      const mine = irritesOf(who);
      if (step % 17 === 0) {
        const cheat = pick(people.filter((p) => p !== who));
        assert.ok(!irritesOf(cheat).can_roll && !irritesOf(cheat).moves.length);
        assert.ok((await cheat.move(id, { type: 'roll', ply })).status >= 400, 'a throw out of turn went through');
      }
      if (mine.phase === 'move' && step % 5 === 0) assert.ok((await who.move(id, { type: 'move', piece: mine.moves[0].piece, n: 7, ply })).status >= 400, 'a die nobody threw was played');
      const go = mine.moves.length ? pick(mine.moves) : null;
      const move: PlayMove = go ? { type: 'move', piece: go.piece, n: go.n, ply } : { type: 'roll', ply, dice: [6, 6] };
      const heard = people.map((p) => p.heard);
      const answers = step % 7 === 3 ? await who.twice(id, move) : [await who.move(id, move)];
      assert.ok(answers.every((g) => g.status < 300), `${JSON.stringify(move)}: ${JSON.stringify(answers)}`);
      await until('everyone hears of it', () => people.every((p, i) => p.heard > heard[i]));
      await until('the table moved on', () => irritesOf(who).event.seq > v.event.seq);
      const { event } = irritesOf(who);
      assert.equal(event.seq, v.event.seq + 1, 'a move sent twice was counted twice');
      for (const s of event.steps ?? []) {
        if (s.sent) seen.add('sent back');
        if (s.bonus) seen.add(`a bonus of ${s.n}`);
        if (s.also !== undefined) seen.add('two out');
      }
      if (event.again) seen.add(`${event.again} dice again`);
      if (event.lost) seen.add('a bonus lost');
    }
    const { winner, reason } = people[0].live!.match!;
    const v = irritesOf(people[0]);
    assert.equal(reason, 'win');
    assert.equal(v.standings![0], winner);
    assert.ok(v.seats.find((s) => s.user_id === winner)!.pieces.every((n) => n === LUDO_IN));
    if (['sent back', 'a bonus of 20', 'a bonus of 10', 'two out', '1 dice again', '2 dice again', 'a bonus lost'].every((w) => seen.has(w))) {
      for (const p of people) await p.leave(id);
      return `${games} games, ${[...seen].sort().join(', ')}`;
    }
  }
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
  sueca,
  ludo,
  irrites,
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
