import { describe, expect, test } from 'bun:test';

import type { LineEars } from '../data/web-games/line';
import { MOST, roomMeter } from '../data/web-games/room-meter';
import { roughLine } from '../data/web-games/rough-line';

function wire() {
  let t = 0;
  let seed = 7;
  const jobs: { at: number; f: () => void }[] = [];
  const rough = roughLine({ now: () => t, random: () => (seed = (seed * 16807) % 2147483647) / 2147483647, later: (f, ms) => void jobs.push({ at: t + ms, f }) });
  const sent: string[] = [];
  const heard: string[] = [];
  let ears!: LineEars;
  const line = rough.over((e) => ((ears = e), { send: (_, b, how) => void sent.push(`${b[0]}${how?.fast ? ' fast' : ''}`), again: () => {}, close: () => {} }))({
    open: () => heard.push('open'), fell: () => heard.push('fell'), came: () => {}, went: () => {}, lost: () => {}, heard: (_, __, b) => heard.push(String(b[0])),
  });
  const run = (ms: number) => {
    const end = t + ms;
    for (;;) {
      const next = jobs.filter((j) => j.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      jobs.splice(jobs.indexOf(next), 1);
      t = Math.max(t, next.at);
      next.f();
    }
    t = end;
  };
  const say = (n: number, fast = false) => line.send('zwo.game', new Uint8Array([n]), { fast });
  const hear = (n: number) => ears.heard('beto', 'zwo.game', new Uint8Array([n]));
  return { rough, sent, heard, say, hear, run, ears: () => ears };
}

describe('a line that can be made worse', () => {
  test('left alone it is the line itself', () => {
    const w = wire();
    w.ears().open();
    w.say(1);
    w.hear(2);
    expect([w.sent, w.heard]).toEqual([['1'], ['open', '2']]);
  });

  test('slow, all that is to get there does, late and in order, also when it is fine again meanwhile', () => {
    const w = wire();
    w.ears().open();
    w.rough.set('slow');
    for (let i = 0; i < 40; i++) {
      w.say(i);
      w.hear(i);
      w.run(20);
    }
    expect(w.sent.length).toBeLessThan(40);
    w.rough.set('fine');
    w.say(40);
    w.hear(40);
    w.run(2000);
    const all = Array.from({ length: 41 }, (_, i) => String(i));
    expect([w.sent, w.heard.slice(1)]).toEqual([all, all]);
    // From here on nothing waits.
    w.say(41);
    expect(w.sent.at(-1)).toBe('41');
  });

  test('slow, some of what may be lost is', () => {
    const w = wire();
    w.rough.set('slow');
    for (let i = 0; i < 200; i++) w.say(1, true);
    w.run(2000);
    expect(w.sent.length).toBeGreaterThan(130);
    expect(w.sent.length).toBeLessThan(195);
  });

  test('with none, the room falls and nothing goes either way, nor what was on its way. Back, it opens', () => {
    const w = wire();
    w.ears().open();
    w.rough.set('slow');
    w.say(1);
    w.rough.set('none');
    w.say(2);
    w.hear(3);
    w.run(5000);
    expect([w.sent, w.heard]).toEqual([[], ['open', 'fell']]);
    // The real one fell and came back meanwhile: it is still the person who said that there is none.
    w.ears().fell();
    w.ears().open();
    expect(w.heard).toEqual(['open', 'fell']);
    w.rough.set('fine');
    w.say(4);
    w.hear(5);
    expect([w.sent, w.heard]).toEqual([['4'], ['open', 'fell', 'open', '5']]);
    // Not when there is no real one to come back to.
    w.rough.set('none');
    w.ears().fell();
    w.rough.set('fine');
    expect(w.heard).toEqual(['open', 'fell', 'open', '5', 'fell']);
  });
});

test('what goes through a room is counted by the second, and what was said is kept to be read', () => {
  let t = 10_000;
  const m = roomMeter(() => t);
  for (let i = 0; i < 80; i++) {
    m.out(500);
    if (i % 2) m.did('me', [['msg', { x: i }], ['set', 'a', 1], ['msg', i, { to: ['b'], fast: true }], 'nonsense', ['mine', 'x', 1]]);
    m.in(200);
    t += 50;
  }
  t += 1;
  const { rate, words } = m.read();
  expect(rate).toEqual({ said: 20, packets: 20, letters: 10_000, heard: 4000 });
  expect(rate.packets).toBe(MOST.packets);
  expect(words.length).toBe(80);
  expect(words.at(-1)).toMatchObject({ from: 'me', to: 1, fast: true, text: '79', size: 2 });
  m.heard('beto', 'x'.repeat(5000));
  expect(m.read().words.at(-1)).toMatchObject({ from: 'beto', to: null, size: 5002 });
  expect(m.read().words.at(-1)!.text.length).toBe(400);
  m.did('me', 'x');
  // Nothing for a while is nothing.
  t += 10_000;
  expect(m.read().rate).toEqual({ said: 0, packets: 0, letters: 0, heard: 0 });
  m.clear();
  expect(m.read().words).toEqual([]);
});
