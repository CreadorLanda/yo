import { describe, expect, test } from 'bun:test';
import type { Entry } from '@/data/mods/host';
import type { Message } from '../../studio/mod-phone/line.ts';
import { Talk, type Heard } from '../../studio/stages/mod/talk.ts';
import { FakeClock, luckOf } from './time.ts';

function chat(count: number, net: 'good' | 'bad' = 'good') {
  const clock = new FakeClock();
  const talk = new Talk(clock, luckOf(5));
  const heard = new Map<number, Heard[]>();
  const join = (id: number) => {
    heard.set(id, []);
    return talk.join(id, net, true, (it) => heard.get(id)!.push(it));
  };
  for (let id = 1; id <= count; id++) join(id);
  const words = (id: number) => heard.get(id)!.flatMap((it) => ('message' in it ? [it.message.text] : []));
  const acts = (id: number) => heard.get(id)!.flatMap((it) => ('placed' in it ? [[it.placed.seq, it.placed.k]] : []));
  return { clock, talk, heard, join, words, acts };
}
let n = 0;
const said = (text: string): Message => ({ id: `m${++n}`, from: 'x', text, at: 0 });
const act = (k: string): Entry => ({ n: 'votes', a: 'vote', x: [k], k });

describe('the chat that the phones of a mod are in', () => {
  test('a message gets to the others, once and in order, and not back to who said it', () => {
    const { clock, talk, words } = chat(3, 'bad');
    for (let i = 0; i < 40; i++) {
      talk.say(1, said(`${i}`));
      clock.go(30);
    }
    clock.go(20_000);
    expect(words(1)).toEqual([]);
    for (const id of [2, 3]) expect(words(id)).toEqual(Array.from({ length: 40 }, (_, i) => `${i}`));
  });
  test('what is shared has one order, the same for all, and who did it is told their place too', () => {
    const { clock, talk, acts } = chat(3, 'bad');
    for (let i = 0; i < 30; i++) {
      expect(talk.act(1 + (i % 3), `p${i % 3}`, act(`k${i}`))).toBe(true);
      clock.go(20);
    }
    clock.go(20_000);
    expect(acts(1)).toHaveLength(30);
    expect(acts(1).map(([seq]) => seq)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
    expect(acts(2)).toEqual(acts(1));
    expect(acts(3)).toEqual(acts(1));
    expect(talk.shared.get().list).toHaveLength(30);
  });

  test('a phone that was away gets all that it missed, once, also what was on its way when it fell', () => {
    const { clock, talk, words, acts } = chat(2);
    talk.say(1, said('before'));
    talk.reach(2, 'good', false);
    for (const it of ['a', 'b', 'c']) talk.say(1, said(it));
    talk.act(1, 'p1', act('one'));
    clock.go(5000);
    expect(words(2)).toEqual([]);
    expect(talk.now.get().seated.get(2)).toBe('fell');
    talk.reach(2, 'good', true);
    clock.go(1000);
    expect(words(2)).toEqual(['before', 'a', 'b', 'c']);
    expect(acts(2)).toHaveLength(1);
  });
  test('what a phone writes with no network waits, and what it does to what is shared is taken back', () => {
    const { clock, talk, words, acts } = chat(2);
    talk.reach(1, 'none', false);
    talk.say(1, said('later'));
    expect(talk.act(1, 'p1', act('lost'))).toBe(false);
    clock.go(3000);
    expect(words(2)).toEqual([]);
    talk.reach(1, 'good', true);
    clock.go(1000);
    expect(words(2)).toEqual(['later']);
    expect(acts(2)).toEqual([]);
  });

  test('whoever comes later finds what was said', () => {
    const { clock, talk, join, words } = chat(1);
    talk.say(1, said('hello'));
    talk.act(1, 'p1', act('one'));
    clock.go(500);
    const found = join(2);
    expect([found.messages.map((m) => m.text), found.shared.map((s) => s.k)]).toEqual([['hello'], ['one']]);
    talk.say(1, said('again'));
    clock.go(500);
    expect(words(2)).toEqual(['again']);
    expect(talk.now.get().seated.size).toBe(2);
    talk.leave(2);
    // One alone has nobody to be tied to.
    expect(talk.now.get().seated.size).toBe(0);
  });
});
