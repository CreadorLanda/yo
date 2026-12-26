import { expect, mock, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import React from 'react';
import { act, create, type ReactTestInstance } from 'react-test-renderer';

import type { LifeCar, LifeView, PlayMove, PlayPerson } from '../data/api/play';
import { looksLeft, noteKey, parked, ranking, signed, squareSize, watchMs, WHEEL_MS, wheelTo } from '../data/play-life';
import { lifeSample } from '../data/play-life-sample';
import en from '../i18n/locales/en';
import pt from '../i18n/locales/pt';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
mock.module('react-native', () => ({
  View: 'View', Pressable: 'Pressable', ScrollView: 'ScrollView',
  Platform: { OS: 'android', select: (o: Record<string, unknown>) => o.default },
  StyleSheet: { create: (s: unknown) => s, absoluteFill: {} },
}));
const gone = { duration: () => undefined };
mock.module('react-native-reanimated', () => ({
  default: { View: 'Moving' }, withTiming: (v: unknown) => v, withDelay: (_: number, v: unknown) => v, interpolate: () => 0,
  useSharedValue: (v: unknown) => ({ value: v, set() {} }), useAnimatedStyle: () => ({}), FadeIn: gone, FadeInDown: gone,
  Easing: { linear: 0, cubic: 0, out: () => 0 },
}));
mock.module('react-native-svg', () => ({ default: 'Svg', Circle: 'Circle', Path: 'Path', Text: 'SvgText' }));
mock.module('@expo/vector-icons/Ionicons', () => ({ default: 'Icon' }));
mock.module('../components/play/drawing', () => ({ Drawing: 'Drawing', useDrawingId: () => 'z' }));
mock.module('../components/play/bits', () => ({ PlaySheet: 'PlaySheet', TableButton: 'TableButton', plural: (k: string) => k }));
mock.module('../components/play/table-theme', () => ({ useTable: () => ({}), useTableStyles: (make: (c: object) => unknown) => make({}) }));
mock.module('../hooks/use-reduce-motion', () => ({ useReduceMotion: () => false }));
mock.module('../components/ui/text', () => ({ Text: 'Text' }));
mock.module('../i18n', () => ({ t: (k: string) => k }));
const { LifeTable } = await import('../components/play/life-table');

const people = ['me', 'n'].map((user_id) => ({ user_id, name: user_id, username: user_id }) as PlayPerson);
function table(view: LifeView, more: { turn?: string; over?: boolean } = {}) {
  const moves: PlayMove[] = [];
  const el = (v: LifeView) => (
    <LifeTable view={v} me="me" people={people} turn={more.turn ?? 'me'} over={!!more.over} width={390} height={500} onMove={async (m) => (moves.push(m), true)} />
  );
  let made!: ReturnType<typeof create>;
  act(() => void (made = create(el(view))));
  return { root: made.root, moves, show: (v: LifeView) => act(() => made.update(el(v))) };
}
const labels = (root: ReactTestInstance, type: string) =>
  root.findAll((n) => (n.type as unknown) === type).map((n) => String(n.props.accessibilityLabel ?? n.props.label));

test('everything the server can say of a life has words in both languages', () => {
  const go = readFileSync(new URL('../../server/internal/modules/play/engine/life.go', import.meta.url), 'utf8');
  const list = (name: string) => [...(new RegExp(`${name}\\s*= \\[\\]lifeCard\\{([\\s\\S]*?\\})\\}?\\n`).exec(go)?.[1] ?? '').matchAll(/\{"(\w+)", -?\d+\}?/g)].map((m) => m[1]);
  const events = [...go.slice(go.indexOf('lifeEvents  =')).matchAll(/\{"(\w+)", -?\d+\}/g)].map((m) => m[1]).slice(0, 16);
  const jobs = [...list('lifeJobs'), ...list('lifeDegrees')];
  const kinds = new Set(lifeSample(['me']).road.map((q) => q.kind));
  expect([jobs.length, events.length, kinds.size]).toEqual([12, 16, 13]);
  const keys = [
    ...jobs.map((id) => `life_job_${id}`), ...events.map((id) => `life_ev_${id}`), ...[...kinds].map((k) => `life_sq_${k}`),
    ...[...list('lifeHouses'), 'rent'].map((id) => `life_house_${id}`),
    ...['study', 'work', 'yes', 'no', 'family', 'career', 'rent'].flatMap((id) => [`life_opt_${id}`, `life_opt_${id}_hint`]),
    ...['path', 'career', 'marry', 'lane', 'house'].map((a) => `life_ask_${a}`),
  ];
  const notes = [...go.matchAll(/s\.note\("(\w+)"/g)].map((m) => m[1]);
  expect(notes.length).toBeGreaterThan(12);
  const picks: Record<string, string[]> = { path: ['study', 'work'], marry: ['yes', 'no'], lane: ['family', 'career'], house: ['rent', 'flat'] };
  for (const kind of notes) for (const id of picks[kind] ?? ['']) keys.push(noteKey({ kind, id }).key.replace('play.', ''));
  for (const [name, words] of [['pt', pt], ['en', en]] as const)
    for (const key of keys) expect((words.play as Record<string, string>)[key], `${name} ${key}`).toBeString();
});

test('the wheel ends on the number the server drew, always the same way round', () => {
  let at = 0;
  for (const roll of [1, 10, 10, 4, 7, 1, 2]) {
    const to = wheelTo(at, roll);
    expect(to - at).toBeGreaterThanOrEqual(1080);
    expect(to - at).toBeLessThan(1440);
    // The number `roll` sits (roll - 1) tenths clockwise of the pointer.
    expect((to + (roll - 1) * 36) % 360).toBe(0);
    at = to;
  }
});

test('the road fits in what is left, on a small phone and on a large one', () => {
  expect(squareSize(390, 500, 12)).toBe(45);
  expect(squareSize(360, 380, 12)).toBe(29);
  expect(squareSize(1200, 2000, 12)).toBe(77);
});

test('six vans on one square are all seen', () => {
  const cars = Array.from({ length: 6 }, (_, i) => ({ user_id: `${i}`, at: 4 }) as LifeCar);
  const spots = cars.map((c) => parked(cars, c.user_id));
  expect(new Set(spots.map((s) => `${s.dx} ${s.dy}`)).size).toBe(6);
  for (const s of spots) expect(Math.max(Math.abs(s.dx), Math.abs(s.dy))).toBeLessThan(0.4);
  expect(parked(cars.slice(0, 1), '0')).toEqual({ dx: 0, dy: 0 });
});

test('a van looks the way the road goes', () => {
  const { road } = lifeSample(['me']);
  const at = (x: number, y: number) => road.findIndex((q) => q.x === x && q.y === y);
  expect(looksLeft(road, at(2, 1))).toBe(false);
  expect(looksLeft(road, at(4, 2))).toBe(true);
  expect(looksLeft(road, at(7, 3.5))).toBe(true);
  expect(looksLeft(road, at(0, 5))).toBe(false);
});

test('amounts and places', () => {
  expect([signed(40), signed(-15)]).toEqual(['+40', '\u221215']);
  expect(ranking(lifeSample(['a', 'b', 'c'], true).cars).map((c) => c.total)).toEqual([415, 310, 265]);
});

test('on my turn I can spin, and on another\u2019s nothing answers', () => {
  const mine = table(lifeSample(['me', 'n']));
  expect(labels(mine.root, 'TableButton')).toEqual(['play.life_people', 'play.life_spin', 'play.life_repay']);
  const theirs = table({ ...lifeSample(['me', 'n']), can_spin: false, can_repay: false }, { turn: 'n' });
  expect(labels(theirs.root, 'TableButton')).toEqual(['play.life_people']);
});

test('a choice shows what there is to choose, and sends it once', () => {
  const { root, moves } = table({ ...lifeSample(['me', 'n']), ask: 'marry', options: [{ id: 'yes', n: -50 }, { id: 'no', n: 60 }], can_spin: false, can_repay: false });
  const no = root.findAll((n) => (n.type as unknown) === 'Pressable' && n.props.accessibilityLabel === 'play.life_opt_no. play.life_opt_no_hint')[0];
  act(() => {
    no.props.onPress();
    no.props.onPress();
  });
  expect(moves[0]).toEqual({ type: 'choose', option: 'no' });
});

test('what a turn did is told after the wheel and the drive, not before', async () => {
  const view = lifeSample(['me', 'n']);
  const { root, show } = table(view);
  const next: LifeView = { ...view, event: { seq: 10, kind: 'turn', by: 'n', roll: 1, path: [38, 39], notes: [{ kind: 'event', id: 'radio', n: 40 }] } };
  const words = () => root.findAll((n) => (n.type as unknown) === 'Text').map((n) => [n.props.children].flat().join(''));
  show(next);
  expect(words()).toContain('play.life_spun');
  expect(words().join()).not.toContain('play.life_event');
  // Nobody is offered a move while it is still going on.
  expect(labels(root, 'TableButton')).toEqual(['play.life_people']);
  await act(() => new Promise((r) => setTimeout(r, watchMs(next.event, false) + 60)));
  expect(words().join()).toContain('play.life_event');
  expect(watchMs(next.event, false)).toBeGreaterThan(WHEEL_MS);
  expect(watchMs(next.event, true)).toBe(0);
});

test('at the end the accounts take the place of the road', () => {
  const { root } = table(lifeSample(['me', 'n'], true), { over: true });
  expect(labels(root, 'TableButton')).toEqual([]);
  expect(root.findAll((n) => (n.type as unknown) === 'Text').map((n) => n.props.children)).toContain(415);
});
