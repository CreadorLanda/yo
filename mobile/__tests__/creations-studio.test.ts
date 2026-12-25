import { describe, expect, test } from 'bun:test';

import { asText, countOf, found, LINES_MOST, placeOf, stackOf, withLine, withTurn, type Line } from '@/data/creations/console';
import { healthOf, HOLDS, runsHow, sumOf, withSecond, SECONDS_MOST, type Second } from '@/data/creations/frames';
import { canPublish, canWithdraw, wayOf } from '@/data/creations/steps';
import { handleFrom, readComments, readErrors, readFinding, readMine, readNumbers, readSession, readSite, readStanding, readTesters, readVersion, wrongHandle } from '@/data/creations/studio-model';
import { gameBridge, readHeard } from '@/data/web-games/bridge';

const log = (text: string, level: 'log' | 'warn' | 'error' = 'log', stack?: string) => ({ level, text, ...(stack ? { stack } : {}) });

describe('the console', () => {
  test('the same line again is counted, and does not push the others out', () => {
    let lines: readonly Line[] = [];
    lines = withLine(lines, log('a'), 1);
    for (let i = 0; i < 5000; i++) lines = withLine(lines, log('b', 'warn'), 2 + i);
    expect(lines.map((l) => [l.text, l.times])).toEqual([['a', 1], ['b', 5000]]);
    expect(countOf(lines, 'warn')).toBe(5000);
  });

  test('it keeps the last ones, and each has a key of its own', () => {
    let lines: readonly Line[] = [];
    for (let i = 0; i < LINES_MOST + 40; i++) lines = withLine(lines, log(`line ${i}`), i);
    expect(lines.length).toBe(LINES_MOST);
    expect(lines[0].text).toBe('line 40');
    expect(new Set(lines.map((l) => l.key)).size).toBe(LINES_MOST);
  });

  test('a new version is marked once, however many came with nothing said', () => {
    let lines = withLine([], log('a'), 1);
    lines = withTurn(lines, 2, 2);
    lines = withTurn(lines, 3, 3);
    expect(lines.map((l) => l.turn)).toEqual([undefined, 3]);
    // What comes after it is never counted with what came before.
    expect(withLine(lines, log('a'), 4).map((l) => l.times)).toEqual([1, 1, 1]);
  });

  test('a line is found by its level and by words, whatever their accents', () => {
    const lines = [log('A posição é má', 'warn'), log('Não abriu', 'error', 'at subir (https://x/g/a.b/ff/som.js:3:1)'), log('tudo bem')].reduce<readonly Line[]>((all, l, i) => withLine(all, l, i), []);
    expect(found(lines, 'error', '').map((l) => l.text)).toEqual(['Não abriu']);
    expect(found(lines, 'all', 'posicao').length).toBe(1);
    expect(found(lines, 'all', 'som.js').length).toBe(1);
    expect(found(lines, 'warn', 'abriu')).toEqual([]);
    expect(found(lines, 'all', ' ')).toBe(lines);
  });

  test('where it was said, without the address it is served from', () => {
    const stack = 'TypeError: x is undefined\n    at jump (https://zwo.example/g/ao.exemplo.corrida/9f86d081884c7d65-3a7b/src/game.js?v=2:120:14)\n    at https://zwo.example/g/ao.exemplo.corrida/9f86d081884c7d65-3a7b/index.html:8:2';
    expect(placeOf(stack)).toBe('src/game.js:120:14');
    expect(placeOf('jump@capacitor://localhost/x.js:1:2')).toBeNull();
    expect(placeOf(undefined)).toBeNull();
    expect(stackOf(stack)).toBe('TypeError: x is undefined\n    at jump (src/game.js:120:14)\n    at index.html:8:2');
  });

  test('as text it says how often, and the steps under it', () => {
    const at = new Date(2026, 11, 25, 9, 5, 7).getTime();
    const lines = withLine(withLine([], log('caiu', 'error', 'at a.js:1:1'), at), log('caiu', 'error', 'at a.js:1:1'), at);
    expect(asText(withTurn(lines, 4, at))).toBe('09:05:07 error caiu (x2)\n    at a.js:1:1\n--- 4 ---');
  });
});

describe('what the probe says', () => {
  test('is read into a known shape, and held to what fits', () => {
    expect(readHeard({ type: 'log', level: 'warn', text: 'x'.repeat(9000) })).toEqual({ type: 'log', level: 'warn', text: 'x'.repeat(4096) });
    expect(readHeard({ type: 'log', level: 'shout', text: 'a' })).toEqual({ type: 'log', level: 'log', text: 'a' });
    expect(readHeard({ type: 'log', level: 'log' })).toBeNull();
    expect(readHeard({ type: 'log', text: { toString: () => 'a' } })).toBeNull();
    expect(readHeard({ type: 'error', message: 'caiu', stack: 'at a.js' })).toEqual({ type: 'log', level: 'error', text: 'caiu', stack: 'at a.js' });
    expect(readHeard({ type: 'frames', fps: 1e9, worst: -4, long: 'x', memory: Infinity })).toEqual({ type: 'frames', fps: 1000, worst: 0, long: 0 });
    expect(readHeard({ type: 'frames', fps: '60' })).toBeNull();
  });

  test('does not take the turn of the game, and only where there is one', () => {
    const speak = (probed: boolean) => {
      let heard = 0;
      const line = gameBridge(() => heard++, () => 0, { probed });
      for (let i = 0; i < 1000; i++) line.hear('{"type":"log","text":"a"}');
      return heard;
    };
    expect(speak(false)).toBe(120);
    expect(speak(true)).toBe(420);
  });
});

describe('how it runs', () => {
  const second = (fps: number, memory?: number): Second => ({ at: 0, fps, worst: 20, long: 1, ...(memory ? { memory } : {}) });

  test('one slow second is not how it runs, and three in a row are', () => {
    expect(runsHow([second(60), second(12), second(60)], 400)).toBe('fine');
    expect(runsHow([second(60), second(44), second(41), second(47)], 400)).toBe('low');
    expect(runsHow([second(20), second(20), second(29)], 400)).toBe('bad');
    expect(runsHow([second(20)], 400)).toBe('fine');
  });

  test('what it takes to open and what it holds count as well', () => {
    expect(runsHow([], HOLDS.opens.low + 1)).toBe('low');
    expect(runsHow([second(60), second(60), second(60, HOLDS.memory.bad + 1)], 300)).toBe('bad');
    expect(healthOf(50, HOLDS.fps)).toBe('fine');
    expect(healthOf(49, HOLDS.fps)).toBe('low');
    expect(healthOf(5000, HOLDS.opens)).toBe('fine');
  });

  test('a minute is kept, and summed up', () => {
    let all: readonly Second[] = [];
    for (let i = 0; i < 100; i++) all = withSecond(all, { type: 'frames', fps: i < 70 ? 10 : 60, worst: i, long: 2 }, i);
    expect(all.length).toBe(SECONDS_MOST);
    expect(sumOf(all)).toEqual({ fps: 35, worst: 99, long: 120 });
    expect(sumOf([])).toBeNull();
  });
});

describe('the way of a version', () => {
  const way = (state: Parameters<typeof wayOf>[0]['state'], more: Partial<Parameters<typeof wayOf>[0]> = {}) => {
    const { done, next } = wayOf({ state, channel: 'public', findings: [], decided: 0, ...more });
    return [done, next];
  };
  const wrong = { rule: 'x', level: 'error', message: { pt: 'a', en: 'a' } } as const;

  test('goes from knot to knot', () => {
    expect(way('checking')).toEqual([1, 'goes']);
    expect(way('review')).toEqual([2, 'goes']);
    expect(way('approved')).toEqual([3, 'waits']);
    expect(way('public')).toEqual([4, 'rests']);
  });

  test('breaks where it was stopped: by the checks, by a person, or after it was out', () => {
    expect(way('refused', { findings: [wrong] })).toEqual([1, 'broke']);
    expect(way('refused', { decided: 5 })).toEqual([2, 'broke']);
    expect(way('refused', { findings: [wrong], decided: 5 })).toEqual([2, 'broke']);
    expect(way('off')).toEqual([3, 'broke']);
  });

  test('one for testing has no team on its way', () => {
    expect(wayOf({ state: 'public', channel: 'beta', findings: [], decided: 0 })).toEqual({ steps: ['sent', 'checked', 'tried'], done: 3, next: 'rests' });
    expect(canWithdraw({ state: 'review', channel: 'public' })).toBe(true);
    expect(canWithdraw({ state: 'public', channel: 'public' })).toBe(false);
    expect(canPublish({ state: 'approved', channel: 'public' })).toBe(true);
    expect(canPublish({ state: 'approved', channel: 'beta' })).toBe(false);
  });
});

describe('what the server tells a creator', () => {
  const version = { build: '0b1f2c3d-aaaa', release: '1.2.0', channel: 'public', state: 'refused', sent_at: '2026-12-25T20:00:00Z', size: 12, reason: 'Falta a idade', findings: [{ rule: 'size.all', level: 'error', message: { pt: 'Pesa demais' }, line: -3 }, { level: 'shout', message: { pt: 'x' } }, null] };

  test('a version, with only the findings that say something', () => {
    const v = readVersion(version)!;
    expect(v.findings).toEqual([{ rule: 'size.all', level: 'error', message: { pt: 'Pesa demais', en: 'Pesa demais' } }]);
    expect(v.reason).toBe('Falta a idade');
    expect(v.published).toBe(0);
    expect(readVersion({ ...version, state: 'burning' })).toBeNull();
    expect(readVersion({ ...version, release: '1.2' })).toBeNull();
    expect(readFinding({ level: 'error', message: 'text' })).toBeNull();
  });

  test('something that was never in the gallery is still theirs to see', () => {
    const mine = readMine({ id: 'ao.exemplo.corrida', kind: 'game', name: 'Corrida', about: { pt: 'a' }, age_rating: '4+', creator: { handle: 'exemplo' }, versions: [version], public: null, counts: { testers: 3, errors: -1 } }, 'https://zwo.example')!;
    expect(mine.last?.state).toBe('refused');
    expect(mine.now).toBeNull();
    expect(mine.listed).toBe(true);
    expect(mine.counts).toEqual({ testers: 3, errors: 0, feedback: 0 });
  });

  test('who is not a creator yet, and whether they may become one', () => {
    expect(readStanding({ creator: null, open: true, terms: 2 })).toEqual({ me: null, open: true, terms: 2 });
    expect(readStanding('no')).toEqual({ me: null, open: false, terms: 1 });
    const me = readStanding({ creator: { handle: 'exemplo', name: 'Exemplo', site: 'javascript:alert(1)', strikes: 9, state: 'closed' } }).me!;
    expect(me).toEqual({ handle: 'exemplo', name: 'Exemplo', verified: false, strikes: 3, closed: true });
  });

  test('a page of theirs is a page of the web', () => {
    expect(readSite('exemplo.ao')).toBe('https://exemplo.ao/');
    expect(readSite('https://exemplo.ao/jogos')).toBe('https://exemplo.ao/jogos');
    for (const bad of ['javascript:alert(1)', 'file:///etc/passwd', 'localhost', '', 7]) expect(readSite(bad)).toBeNull();
  });

  test('testers, errors and comments that cannot be read are left out', () => {
    expect(readTesters({ testers: [{ user_id: 'u-1234', username: 'ana', state: 'in', opened: 4, seconds: 90, avatar: 'javascript:x' }, { username: 'sem-id' }] })).toEqual({
      testers: [{ id: 'u-1234', username: 'ana', name: 'ana', state: 'in', opened: 4, seconds: 90, errors: 0, seen: 0 }],
      most: 100,
    });
    expect(readErrors({ errors: [{ id: 'e-1234', message: 'x is undefined', count: 0, devices: ['Redmi 9A', 7] }, { id: 'e-1234' }] })).toEqual([
      { id: 'e-1234', message: 'x is undefined', count: 1, people: 0, release: '', devices: ['Redmi 9A'], first: 0, last: 0 },
    ]);
    expect(readComments({ items: [{ id: 'c-1234', by: { user_id: 'u-1234', username: 'ana' }, text: 'Bom', picture: 'data:text/html,x' }], next: 5 })).toEqual({
      items: [{ id: 'c-1234', by: { id: 'u-1234', username: 'ana', name: 'ana' }, text: 'Bom', release: '', device: '', at: 0 }],
      next: null,
    });
  });

  test('a month has all its days', () => {
    const now = Date.UTC(2026, 11, 25, 12);
    const n = readNumbers({ users: 40, days: [{ day: '2026-12-24', users: 7 }, { day: '2020-01-01', users: 9 }] }, now);
    expect(n.days.length).toBe(30);
    expect(n.days[29]).toEqual({ day: '2026-12-25', users: 0 });
    expect(n.days[28]).toEqual({ day: '2026-12-24', users: 7 });
    expect(n.days.reduce((a, d) => a + d.users, 0)).toBe(7);
  });

  test('a session that says no kind is not opened', () => {
    expect(readSession({ session: 's-12345', kind: 'game', name: 'Corrida', turn: 3 })?.turn).toBe(3);
    expect(readSession({ session: 's-12345', kind: 'app' })).toBeNull();
    expect(readSession({ session: '../x', kind: 'game' })).toBeNull();
  });
});

describe('the name of a creator', () => {
  test('is made from what they are called', () => {
    expect(handleFrom('Estúdio Kianda')).toBe('estudio-kianda');
    expect(handleFrom('  João & Zé, Lda. ')).toBe('joao-ze-lda');
    expect(handleFrom('日本')).toBe('');
    expect(handleFrom('a'.repeat(29) + ' bc')).toBe('a'.repeat(29));
  });

  test('is told what is wrong with it', () => {
    expect(wrongHandle('ze')).toBe('short');
    expect(wrongHandle('Zé Ninguém')).toBe('shape');
    expect(wrongHandle('-kianda')).toBe('edges');
    expect(wrongHandle('kianda--lab')).toBe('edges');
    expect(wrongHandle('kianda-2')).toBeNull();
  });
});
