import type { Phone } from '@zwosocial/world/testing';

/**
 * Hands that are not perfect: they aim up to so many degrees beside it, another way each half a second, and the jump comes
 * later than it should. What such hands can do, somebody who plays for the first time can do as well.
 */
export function clumsy(phone: Phone, seed: number, crooked = 14, late = 0.16): Phone {
  let s = seed >>> 0;
  const luck = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  let [beside, until, jumps] = [0, 0, 0];
  const now = () => phone.world.time;
  return new Proxy(phone, {
    get(it, name) {
      if (name === 'go')
        return (to: Parameters<Phone['go']>[0], how?: 'walk' | 'run', near?: number) => {
          if (typeof to === 'string') return it.go(to, how, near);
          if (now() > until) [beside, until] = [((luck() - 0.5) * 2 * crooked * Math.PI) / 180, now() + 0.3 + luck() * 0.4];
          const [x, z] = to.length === 3 ? [to[0], to[2]] : to;
          const [dx, dz] = [x - it.at[0], z - it.at[2]];
          it.go([it.at[0] + dx * Math.cos(beside) + dz * Math.sin(beside), it.at[2] + dz * Math.cos(beside) - dx * Math.sin(beside)], how, near);
        };
      if (name === 'jump')
        return (held?: number) => {
          if (now() < jumps) return;
          const wait = luck() * late;
          jumps = now() + wait + 0.25;
          setTimeout(() => it.jump(held), wait * 1000);
        };
      const v = Reflect.get(it, name, it) as unknown;
      return typeof v === 'function' ? v.bind(it) : v;
    },
  });
}
