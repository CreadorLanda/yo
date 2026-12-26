import { expect, test } from 'bun:test';
import { MeshBasicMaterial, PerspectiveCamera, type BufferGeometry } from 'three';
import { HAIRS, readLook, writeLook } from '../src/look';
import { makeBody } from '../src/seen/body';
import type { WorldLight } from '../src/seen/light';
import { bodiesOf, Crowd } from '../src/seen/people';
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

test('a body is made again only when it looks different, and once a second at the most', () => {
  const light = { surface: () => new MeshBasicMaterial(), shade: () => new MeshBasicMaterial(), shared: {}, color: () => [1, 1, 1] } as unknown as WorldLight;
  const crowd = new Crowd(light, 2);
  const mesh = (crowd as unknown as { mesh: { setGeometryAt(id: number, g: BufferGeometry): number } }).mesh;
  const set = mesh.setGeometryAt.bind(mesh);
  let made = 0;
  mesh.setGeometryAt = (id, g) => {
    made++;
    return set(id, g);
  };
  const eye = new PerspectiveCamera();
  const wait = (seconds: number) => {
    for (let k = 0; k < seconds * 20; k++) crowd.update(crowd.time, 0.05, eye);
  };
  const look = readLook('');
  const who = crowd.join(look);
  const one = made;
  expect(one).toBeGreaterThan(0);
  // As when they sit down, or grow, or take something in their hands.
  for (let k = 0; k < 30; k++) who.dress({ ...look });
  wait(1.5);
  expect(made).toBe(one);
  // Thirty other shirts in three seconds, and what stays is the last one.
  for (let k = 0; k < 60; k++) {
    who.dress({ ...look, top: k % 5 });
    wait(0.05);
  }
  expect(made / one).toBeLessThanOrEqual(5);
  wait(1.2);
  expect((who as unknown as { worn: string }).worn).toBe(writeLook({ ...look, top: 4 }));
});
