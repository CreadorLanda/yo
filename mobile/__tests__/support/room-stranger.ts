/**
 * A phone whose program is somebody else's. It is who it says it is, because the
 * wire sees to that, and it puts there whatever it likes: what it heard, changed
 * here and there, which gets deeper into the others than what is made up.
 */
import type { Luck, Phone, World } from './room-net';

/** Takes the place of the program of a phone. */
export function stranger(world: World, from: Phone) {
  from.core = { ...from.core, tick() {}, hear() {}, do() {} };
  // As if its game had been opened anew.
  const life = Math.floor(world.t + from.skew);
  return {
    life,
    /** Text as it is, or a packet. */
    says(what: unknown, to: readonly Phone[] = world.phones, fast = false) {
      const data = typeof what === 'string' ? what : JSON.stringify({ life, ...(what as object) });
      if (from.up) for (const p of to) if (p !== from) world.deliver(from, p, data, fast);
    },
  };
}

const NUMBERS = [0, 1, -1, 2, 0.5, 200, 511, 512, 1e6, 1e12 - 1, 1e12, 1e14 - 1, 1e14, 2 ** 53 - 2, 2 ** 53 - 1, 2 ** 53, 1e300, null, '1', true];

/** The same thing, wrong in a few places. */
function changed(v: unknown, dice: Luck, words: readonly string[], often: number): unknown {
  if (dice.chance(often / 4)) return dice.pick<unknown>([null, 0, '', [], {}, [[]], v, [v], { a: v }, dice.pick(NUMBERS), dice.pick(words)]);
  if (typeof v === 'number') return dice.chance(often) ? (dice.chance(0.6) ? v + dice.pick([-1000, -5, -1, 1, 2, 5, 1000, 60_000, 1e7]) : dice.pick(NUMBERS)) : v;
  if (typeof v === 'string') return dice.chance(often) ? dice.pick(words) : v;
  if (Array.isArray(v)) {
    const all = v.map((x) => changed(x, dice, words, often));
    if (all.length && dice.chance(often)) all.splice(dice.whole(0, all.length - 1), dice.whole(0, 2), ...(dice.chance(0.5) ? [dice.pick(all)] : []));
    return all;
  }
  if (typeof v !== 'object' || v === null) return v;
  const all = Object.entries(v).filter(() => !dice.chance(often / 3));
  return Object.fromEntries(all.map(([k, x]) => [dice.chance(often / 2) ? dice.pick(words) : k, changed(x, dice, words, often)]));
}

/** Goes on for `ms`, a few times a second: all that anybody says is known to it. */
export function harass(world: World, from: Phone, ms: number) {
  const { luck: dice } = world;
  const bad = stranger(world, from);
  const heard: string[] = [];
  const listen = world.onPacket;
  world.onPacket = (p, data, how) => {
    listen(p, data, how);
    if (heard.push(data) > 60) heard.splice(dice.whole(0, 59), 1);
  };
  const words = [...world.phones.map((p) => p.who), ...world.phones.map((p) => p.person.id), 'x', 'points', 'round', 'turn', 's', 'o', 'm', 'all', 'own', '__proto__', 'constructor'];
  const end = world.t + ms;
  const pace = dice.pick([20, 100, 400]);
  const go = () => {
    if (world.t > end || from.off) return;
    world.at(pace * dice.between(0.3, 1.7), go);
    if (!heard.length) return;
    const packet = JSON.parse(dice.pick(heard)) as { life: number };
    const often = dice.pick([0, 0.01, 0.05, 0.3]);
    const wrong = changed(packet, dice, words, often);
    // Most of the time it sticks to one life, as its own program would.
    if (dice.chance(0.8) && typeof wrong === 'object' && wrong !== null) (wrong as { life: unknown }).life = bad.life;
    const text = JSON.stringify(wrong) ?? 'null';
    bad.says(dice.chance(0.02) ? text.slice(0, dice.whole(0, text.length)) : text, dice.chance(0.6) ? world.phones : [dice.pick(world.phones)], dice.chance(0.3));
  };
  world.at(0, go);
}
