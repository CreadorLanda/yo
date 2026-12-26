import { describe, expect, test } from 'bun:test';

import { begun, heard, readWaiting, reportOf, together, type RunReport } from '@/data/creations/run-report';

const phone = { model: 'Tecno Spark 8C', os: 'Android 12', app: '2.0.0' };
const frames = (fps: number) => ({ type: 'frames', fps, worst: 20, long: 0 }) as const;
const broke = (text: string, stack?: string) => ({ type: 'log', level: 'error', text, ...(stack ? { stack } : {}) }) as const;
const report = (more: Partial<RunReport> = {}): RunReport => ({ build: 'b1', device: phone, opened: 1, seconds: 60, errors: [], ...more });

describe('how a version under test ran', () => {
  test('is how long it was open, how it moved after its first second, and what broke', () => {
    let run = begun('b1', 1000);
    for (const fps of [4, 60, 58, 59]) run = heard(run, frames(fps));
    run = heard(run, broke('x is undefined', 'at go (https://api.zwosocial.com/g/ao.exemplo.corrida/abc-def/js/game.js:12:34)'));
    run = heard(run, broke('x is undefined', 'at go (https://api.zwosocial.com/g/ao.exemplo.corrida/abc-def/js/game.js:12:34)'));
    run = heard(run, { type: 'log', level: 'log', text: 'a secret of whoever plays' });
    expect(reportOf(run, 91_000, phone)).toEqual({ build: 'b1', device: phone, opened: 1, seconds: 90, fps: 59, errors: [{ message: 'x is undefined', stack: 'at go (js/game.js:12:34)', count: 2 }] });
  });

  test('says no number that was not measured, and none that a clock made up', () => {
    const run = begun('b1', 10_000);
    expect('fps' in reportOf(heard(run, frames(12)), 11_000, phone)).toBe(false);
    expect(reportOf(run, 5000, phone).seconds).toBe(0);
    expect(reportOf(run, 10_000 + 9 * 86_400_000, phone).seconds).toBe(6 * 3600);
  });

  test('a game that breaks at every picture sends a few errors, and short ones', () => {
    let run = begun('b1', 0);
    for (let i = 0; i < 500; i++) run = heard(run, broke(`error ${i} ${'x'.repeat(5000)}`, 's'.repeat(9000)));
    const { errors } = reportOf(run, 1000, phone);
    expect(errors.length).toBe(20);
    expect(errors[0].message.length).toBe(1000);
    expect(errors[0].stack.length).toBe(4000);
  });
});

describe('what waits to be told', () => {
  test('several openings of one version are one', () => {
    const one = together(report({ seconds: 30, fps: 60, errors: [{ message: 'a', stack: '', count: 1 }] }), report({ seconds: 90, fps: 40, errors: [{ message: 'a', stack: '', count: 2 }, { message: 'b', stack: '', count: 1 }] }));
    expect(one).toEqual(report({ opened: 2, seconds: 120, fps: 45, errors: [{ message: 'a', stack: '', count: 3 }, { message: 'b', stack: '', count: 1 }] }));
    expect(together(report(), report())).toEqual(report({ opened: 2, seconds: 120 }));
  });

  test('another version is never mixed with it', () => {
    expect(together(report(), report({ build: 'b2' }))).toBeNull();
  });

  test('what was kept is read again with care', () => {
    const kept = readWaiting({ 'ao.exemplo.corrida': { ...report({ fps: 59.5 }), errors: [{ message: 'a', stack: 5, count: -2 }, 'x', {}] }, 'ao.exemplo.torta': { build: 7 }, 'ao.exemplo.nada': null });
    expect([...kept.keys()]).toEqual(['ao.exemplo.corrida']);
    expect(kept.get('ao.exemplo.corrida')).toEqual(report({ fps: 59.5, errors: [{ message: 'a', stack: '', count: 1 }] }));
    for (const bad of [null, 'x', [], 4]) expect(readWaiting(bad).size).toBe(0);
  });
});
