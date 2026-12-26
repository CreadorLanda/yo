/**
 * A game played by a few phones on a network that misbehaves, made up from a
 * seed. When it is over, and the network has been calm for a while, every phone
 * has to be in the same room.
 */
import { luck, World, type Phone } from './room-net';
import { harass } from './room-stranger';

export type Story = {
  players: number;
  watchers?: number;
  /** For how long things go wrong, in ms. */
  lasts?: number;
  /** What may happen besides playing. */
  falls?: boolean;
  leaves?: boolean;
  cuts?: boolean;
  late?: boolean;
  swaps?: boolean;
  restarts?: boolean;
  /** One of the players runs a program that means harm. It is gone by the end. */
  harm?: boolean;
  net?: Partial<World['net']>;
};

const NAMES = ['Nzinga', 'Beto', 'Yara', 'Kiala', 'Tina', 'Nelo', 'Zola', 'Ari', 'Edson', 'Luena', 'Mauro', 'Isa'];
const KEYS = ['round', 'turn', 'ball', 'score', 'map', 'bonus'];
const OWN = ['x', 'y', 'points', 'ready'];

export function tell(seed: number, story: Story): World {
  const dice = luck(seed);
  const world = new World(dice);
  const { between, whole, chance, pick } = dice;
  const { players, watchers = 0, lasts = 20_000 } = story;
  Object.assign(world.net, { delay: between(10, 200), jitter: between(0, 150), loss: between(0, 0.12) }, story.net);
  const all: Phone[] = [];
  for (let i = 0; i < players + watchers; i++) {
    const phone = world.phone(NAMES[i], i < players ? i : null);
    all.push(phone);
    world.at(story.late ? between(0, lasts * 0.7) : between(0, 400), () => world.connect(phone));
  }
  const end = world.t + lasts;

  /** What each game has said: how many times it began to, and how many messages since then. */
  const count = new Map<object, { e: number; k: number; room: number }>();
  let begun = 0;
  // Each one plays at a pace of their own, and some never rest.
  all.forEach((phone, i) => {
    const pace = pick([40, 120, 400, 1500]);
    const move = () => {
      if (world.t > end) return;
      world.at(pace * between(0.3, 1.7), move);
      if (phone.off) return;
      switch (whole(0, 9)) {
        case 0:
        case 1:
        case 2:
          if (phone.game.joined && phone.person.seat !== null) {
            const { moves } = phone.game;
            let c = count.get(phone.game);
            // What it had still to say in one room is not said in another.
            if (!c || c.room !== moves.length) count.set(phone.game, (c = { e: ++begun, k: 0, room: moves.length }));
            c.k++;
            phone.did(['msg', { e: c.e, k: c.k }]);
          }
          break;
        case 3:
          phone.did(['set', pick(KEYS), { by: i, v: whole(0, 1e6) }]);
          break;
        case 4:
          phone.did(['set', pick(KEYS), whole(0, 9)], ['mine', 'points', whole(0, 99)]);
          break;
        case 5:
          phone.did(chance(0.5) ? ['set', pick(KEYS)] : ['mine', pick(OWN)]);
          break;
        case 6:
          phone.did(['msg', { fast: whole(0, 99) }, { fast: true }]);
          break;
        case 7:
          phone.did(['msg', { secret: whole(0, 99), for: 1 }, { to: [pick(all).person.id] }]);
          break;
        default:
          phone.did(['mine', 'x', between(0, 1)], ['mine', 'y', whole(0, 500)]);
      }
    };
    world.at(between(0, 1000), move);
  });

  // And things go wrong.
  const trouble = () => {
    if (world.t > end) return;
    world.at(between(300, lasts / 5), trouble);
    const phone = pick(all);
    if (phone.off || !phone.up) return;
    const what = whole(0, 5);
    if (what === 0 && story.falls) world.fall(phone, pick([400, 1500, 4000, 10_000, between(100, 12_000)]), chance(0.3));
    else if (what === 1 && story.leaves && world.here.length > 2) {
      if (chance(0.3)) {
        // Falls and never comes back: in the end their seat does not wait any longer.
        world.drop(phone);
        world.at(between(3000, 15_000), () => world.giveUp(phone));
        return;
      }
      world.leave(phone);
      if (chance(0.4))
        world.at(between(500, 8000), () => {
          world.fresh(phone);
          world.connect(phone);
        });
    } else if (what === 2 && story.cuts) {
      const other = pick(all);
      if (other === phone) return;
      world.part(phone, other, true);
      world.at(between(500, 12_000), () => world.part(phone, other, false));
    } else if (what === 3 && story.swaps) {
      const from = pick(all.filter((p) => p.person.seat !== null));
      const to = pick(all.filter((p) => p.person.seat === null));
      if (!from || !to || from.off || to.off) return;
      const { seat } = from.person;
      // What they were about to say is not said.
      count.delete(from.game);
      world.seat(from, null);
      world.seat(to, seat);
      if (world.stranger) world.watched.add(from);
    } else if (what === 4 && story.restarts) {
      world.drop(phone, 0);
      world.at(between(200, 4000), () => {
        if (phone.off || phone.up) return;
        world.fresh(phone);
        world.connect(phone);
      });
    } else if (what === 5 && story.falls) {
      phone.asleep = true;
      world.at(between(100, 9000), () => (phone.asleep = false));
    }
  };
  world.at(between(500, 3000), trouble);
  const { watched } = world;
  if (story.harm) {
    const phone = pick(all.slice(0, players));
    const from = between(1000, lasts / 2);
    world.at(from, () => {
      if (phone.off || !phone.up) return;
      world.stranger = phone;
      for (const p of all) if (p.person.seat === null) watched.add(p);
      harass(world, phone, lasts - from);
      world.at(between(5000, lasts - from), () => (phone.up ? world.leave(phone) : world.giveUp(phone)));
    });
  }
  world.run(lasts);

  // All is well again.
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) world.part(all[i], all[j], false);
  Object.assign(world.net, { loss: 0.005, jitter: 20, delay: 50 });
  for (const phone of all) phone.asleep = false;
  // Most of what went wrong is right again in a few seconds. The last of it may take longer.
  world.run(10_000);
  for (let i = 0; i < 8 && wrongIn(world).length; i++) world.run(5000);
  return world;
}

const text = (v: unknown): string => JSON.stringify(sorted(v));
const sorted = (v: unknown): unknown =>
  Array.isArray(v) || typeof v !== 'object' || v === null
    ? v
    : Object.fromEntries(
        Object.entries(v)
          .sort(([a], [b]) => (a < b ? -1 : 1))
          .map(([k, x]) => [k, sorted(x)]),
      );

/** What is wrong in the end, in words, or nothing. */
export function wrongIn(world: World): string[] {
  const wrong: string[] = [];
  const here = world.here;
  const playing = here.filter((p) => p.person.seat !== null).sort((a, b) => a.person.seat! - b.person.seat!);
  const no = (phone: Phone, what: string) => wrong.push(`${phone.person.name}: ${what}`);
  const first = playing[0]?.core.look();
  for (const phone of here) {
    const { game, core } = phone;
    const look = core.look();
    if (look.stage !== 'in' || !game.joined) {
      no(phone, `is ${look.stage}`);
      continue;
    }
    if (!first) continue;
    if (text(look.state) !== text(first.state)) no(phone, `keeps ${text(look.state)} and not ${text(first.state)}`);
    for (const p of here) {
      const theirs = text(p.core.look().mine[p.person.id] ?? {});
      if (text(look.mine[p.person.id] ?? {}) !== theirs) no(phone, `has ${text(look.mine[p.person.id])} of ${p.person.name} and not ${theirs}`);
    }
    if (look.host !== playing[0].person.id) no(phone, `thinks that the host is ${look.host}`);
    // Whoever watches cannot measure how long the time took to get to them.
    if (Math.abs(look.time - first.time) > (phone.person.seat === null ? 160 : 90)) no(phone, `is ${Math.round(look.time - first.time)} ms off`);
    // And the game knows it.
    if (text(game.state) !== text(look.state)) no(phone, `told its game ${text(game.state)} and keeps ${text(look.state)}`);
    if (game.host !== look.host) no(phone, `told its game that the host is ${game.host}`);
    if (Math.abs(game.time() - look.time) > 60) no(phone, `told its game a time ${Math.round(game.time() - look.time)} ms off`);
    const seed = playing[0].game.seed;
    if (game.seed !== seed) no(phone, `drew ${game.seed} and not ${seed}`);
    const people = here.map((p) => p.person.id).sort();
    const known = [...game.people.keys()].sort();
    if (text(known) !== text(people)) no(phone, `told its game that ${known} are here, and they are ${people}`);
    if (game.away.size) no(phone, `told its game that ${[...game.away]} fell, and all are here`);
    for (const p of here) {
      if (game.people.get(p.person.id)?.seat !== p.person.seat) no(phone, `thinks that ${p.person.name} sits in ${game.people.get(p.person.id)?.seat}`);
      if (text(game.mine[p.person.id] ?? {}) !== text(look.mine[p.person.id] ?? {}))
        no(phone, `told its game ${text(game.mine[p.person.id])} of ${p.person.name}, and has ${text(look.mine[p.person.id])}`);
    }
  }
  // Whatever happened, nobody hears twice, out of order, or with a hole that they were not told of.
  for (const phone of world.phones) {
    const at = new Map<string, { e: number; k: number; i: number }>();
    // Whoever left while coming back was not told yet.
    const last = here.includes(phone) ? (phone.game.breaks.at(-1) ?? 0) : Infinity;
    // Of whoever is away, what they said last comes from the host, and so does everything for one who only watches
    // and was away. A host that lies can leave words out, or change them.
    const lied = !!world.stranger;
    if (phone === world.stranger || (lied && world.watched.has(phone))) continue;
    for (const what of phone.game.odd.slice(0, 1)) no(phone, `told its game: ${what}`);
    phone.game.heard.forEach(({ from, data }, i) => {
      if (phone.game.moves.includes(i)) at.clear();
      if (from === world.stranger?.person.id) return;
      const { e, k, secret, for: only } = data as { e: number; k?: number; secret?: number; for?: number };
      if (secret !== undefined && only !== 1) no(phone, 'heard something that was not for it');
      if (k === undefined) return;
      const was = at.get(from);
      if (was && (e < was.e || (e === was.e && (k <= was.k || (!lied && k !== was.k + 1 && last <= was.i))))) no(phone, `heard ${e}:${k} of ${from} after ${was.e}:${was.k}`);
      at.set(from, { e, k, i });
    });
  }
  return wrong;
}
