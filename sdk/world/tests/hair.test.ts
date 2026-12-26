import { expect, test } from 'bun:test';
import { HAIRS, readLook } from '../src/look';
import { makeBody } from '../src/seen/body';
import { bodiesOf } from '../src/seen/people';
import { bare, looksAt, RAYS } from './heads';

const looks = HAIRS.map((it, hair) => ({ name: it.en, look: { ...readLook(''), hair, wear: 0 } })).slice(1);
const skin = (hits: ReturnType<typeof looksAt>) => hits.filter(bare).length / RAYS.length;

test('no hair has holes, in any of the sizes that a person is drawn in, and none is worse than another', () => {
  const worst: Record<string, number> = {};
  for (const { name, look } of looks) {
    // What is bare in the finest shape is meant to be, as the neck under a head wrap is.
    const whole = skin(looksAt(makeBody(look, 1)));
    worst[name] = Math.max(...bodiesOf(look).map((g, size) => {
      const more = skin(looksAt(g)) - whole;
      expect(more, `${name}, size ${size}`).toBeLessThan(0.03);
      return more;
    }));
  }
  const all = Object.values(worst);
  expect(Math.max(...all) - Math.min(...all), JSON.stringify(worst)).toBeLessThan(0.03);
}, 60_000);

test('from far away every hair is still as large as it is from near', () => {
  for (const { name, look } of looks) {
    const [near, ...others] = bodiesOf(look).map((g) => looksAt(g));
    for (const [k, hits] of others.entries()) {
      const lost = hits.reduce((sum, hit, i) => sum + Math.abs((hit?.r ?? 0) - (near[i]?.r ?? 0)), 0) / RAYS.length;
      expect(lost, `${name}, size ${k + 1}`).toBeLessThan(k < 2 ? 0.02 : 0.025);
    }
  }
}, 60_000);
