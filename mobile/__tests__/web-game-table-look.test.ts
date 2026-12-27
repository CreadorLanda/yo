import { describe, expect, test } from 'bun:test';

import type { PlayCan, PlayPerson, WebTable, WebTableCard } from '../data/api/play';
import { cardDoor, facesOf, freeSeat, newsOf, openTableOf, peopleAt, type Someone } from '../data/web-games/table-look';

const person = (user_id: string, seat: number) => ({ user_id, name: user_id, username: user_id, avatar: '', seat, wins: 0, media_ok: true, ready: false, friend: true }) as PlayPerson;
const table = (people: [string, number][], seats = 2) => ({ id: 't', web: { id: 'trumuno', build: 'b', name: 'Trumuno', seats }, people: people.map(([id, seat]) => person(id, seat)) }) as unknown as WebTable;
const card = (people: [string, number][], can: PlayCan, more: object = {}) => ({ ...table(people), can, max_people: 16, ...more }) as unknown as WebTableCard;
const brief = (all: readonly Someone[]) => all.map((p) => [p.person.user_id, p.seat, p.here]);

describe('who is at a table', () => {
  test('whoever plays comes first, by seat, and then whoever watches', () => {
    const t = table([['tina', 5], ['beto', 1], ['nzinga', 0], ['zeca', 2]]);
    expect(brief(peopleAt(t, 'nzinga', new Set(['nzinga', 'beto'])))).toEqual([['nzinga', 0, true], ['beto', 1, true], ['zeca', null, true], ['tina', null, true]]);
    // Whoever only watches says nothing, so nobody can tell that they fell.
    expect(brief(peopleAt(t, 'nzinga', new Set(['nzinga'])))[1]).toEqual(['beto', 1, false]);
    // While this phone is still on its way, nobody is taken for gone.
    expect(brief(peopleAt(t, 'nzinga')).every((p) => p[2])).toBe(true);
    expect([freeSeat(t), freeSeat(table([['nzinga', 0], ['tina', 4]]))]).toEqual([false, true]);
  });

  test('one thing at a time is said, and the one that matters', () => {
    const both = new Set(['nzinga', 'beto']);
    const t = table([['nzinga', 0], ['beto', 1]]);
    const now = peopleAt(t, 'nzinga', both);
    const fell = peopleAt(t, 'nzinga', new Set(['nzinga']));
    expect(newsOf(now, now)).toBeNull();
    expect(newsOf(peopleAt(table([['nzinga', 0]]), 'nzinga', both), now)).toEqual({ what: 'came', who: 'beto' });
    expect(newsOf(now, fell)).toEqual({ what: 'fell', who: 'beto' });
    expect(newsOf(fell, now)).toEqual({ what: 'back', who: 'beto' });
    expect(newsOf(fell, peopleAt(table([['nzinga', 0]]), 'nzinga', both))).toEqual({ what: 'left', who: 'beto' });
    expect(newsOf(peopleAt(table([['nzinga', 0], ['beto', 3]]), 'nzinga', both), now)).toEqual({ what: 'plays', who: 'beto' });
    // Somebody arrives in the moment that another falls.
    expect(newsOf(now, peopleAt(table([['nzinga', 0], ['beto', 1], ['tina', 2]]), 'nzinga', new Set(['nzinga'])))).toEqual({ what: 'fell', who: 'beto' });
    // What happens to me is said in other words.
    expect(newsOf(now, peopleAt(table([['beto', 1]]), 'nzinga', both))).toBeNull();
  });

  test('past the faces there is room for, a number says how many more', () => {
    const at = (n: number) => facesOf(peopleAt(table(Array.from({ length: n }, (_, i) => [`p${i}`, i]), 8), 'p0'));
    expect([at(1), at(3)].map((x) => [x.faces.length, x.more])).toEqual([[1, 0], [3, 0]]);
    expect([at(4).faces.length, at(4).more, at(16).more]).toEqual([2, 2, 14]);
  });
});

describe('the card of a table', () => {
  test('it lets in to play while there is a seat, and to watch after that', () => {
    expect(cardDoor(card([['nzinga', 0]], 'join'))).toBe('join');
    expect(cardDoor(card([['nzinga', 0], ['beto', 1]], 'join'))).toBe('watch');
    expect((['in', 'ask', 'pending', 'full', 'closed', 'friends_only', 'declined'] as const).map((can) => cardDoor(card([['nzinga', 0]], can)))).toEqual(['in', 'ask', 'asked', 'no', 'no', 'no', 'no']);
  });

  test('one of a version under test is told apart, and offered only where that very version is on the screen', () => {
    const test_ = { web: { id: 'trumuno', build: 'beta-1', name: 'Trumuno', seats: 2, channel: 'beta', by: 'Tina' } };
    const inIt = card([['a', 0]], 'join', { id: 'inIt', ...test_ });
    const outOfIt = card([['a', 0]], 'testing', { id: 'outOfIt', ...test_ });
    const everybody = card([['b', 0]], 'join', { id: 'everybody' });
    expect(cardDoor(outOfIt)).toBe('testing');
    // Whoever has the one of the gallery is not led to a table of the test, nor the other way.
    expect(openTableOf([inIt, everybody], 'trumuno')?.id).toBe('everybody');
    expect(openTableOf([inIt, everybody], 'trumuno', 'beta-1')?.id).toBe('inIt');
    expect(openTableOf([inIt], 'trumuno', 'beta-2')).toBeUndefined();
    expect(openTableOf([outOfIt], 'trumuno')).toBeUndefined();
    expect(openTableOf([outOfIt], 'trumuno', 'beta-1')).toBeUndefined();
  });

  test('in a chat with two tables, the one that waits for somebody is offered', () => {
    const full = card([['a', 0], ['b', 1]], 'join', { id: 'full' });
    const waits = card([['c', 0]], 'join', { id: 'waits' });
    const mine = card([['me', 0]], 'in', { id: 'mine' });
    expect(openTableOf([full, waits], 'trumuno')?.id).toBe('waits');
    expect(openTableOf([full, waits, mine], 'trumuno')?.id).toBe('mine');
    expect(openTableOf([full], 'trumuno')?.id).toBe('full');
    expect(openTableOf([full], 'papagaio')).toBeUndefined();
    expect(openTableOf([card([['a', 0]], 'closed')], 'trumuno')).toBeUndefined();
    expect(openTableOf(null, 'trumuno')).toBeUndefined();
  });
});
