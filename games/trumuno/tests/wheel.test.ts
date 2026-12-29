import { expect, test } from 'bun:test';
import { Vector3 } from 'three';
import { LEVELS } from '../src/levels';
import { Match, wheelAt, type Level, type Said } from '../src/match';
import { cues, pack, settle } from '../src/message';
import { arc, makePath } from '../src/path';

type Shot = [x: number, y: number, bend: number, speed: number];
const play = (l: Level, [x, y, bend, speed]: Shot, trick: boolean, wait = 0) => {
  const said: Said[] = [];
  const m = new Match(l, (e) => said.push(e));
  m.trick = trick;
  for (let i = 0; i < wait * 120; i++) m.step(1 / 120);
  m.play(settle(makePath(m.ball.p.clone(), new Vector3(x, y, 0), arc(bend), speed, 'shot')));
  const met: number[] = [];
  for (let i = 0; i < 1200 && m.phase !== 'after'; i++) m.step(1 / 120);
  const end = said.find((e) => e.kind === 'goal' || e.kind === 'miss');
  met.push(m.ball.p.x, m.ball.p.y);
  for (let i = 0; i < 240; i++) m.step(1 / 120);
  return { m, said, met, end: end?.kind === 'miss' ? end.why : (end?.kind ?? '') };
};
const ALONE = LEVELS.filter((l) => l.keeper !== undefined && !l.mates?.length);
const LOW: Shot[] = [-2.2, -1.7, 1.7, 2.2].flatMap((x) => [0.2, 0.5].flatMap((y) => [-3, 0, 3].flatMap((b) => [18, 24].map((s): Shot => [x, y, b, s]))));

test('the save with the foot is for a low corner that would have been a goal, and changes nothing else', () => {
  let feet = 0;
  for (const l of ALONE)
    for (const shot of LOW) {
      const [plain, trick] = [play(l, shot, false).end, play(l, shot, true).end];
      if (trick === 'wheel') feet++;
      expect(trick === plain || (plain === 'goal' && trick === 'wheel'), `play ${l.id} ${shot}: ${plain}, ${trick}`).toBe(true);
    }
  expect(feet).toBeGreaterThan(300);
});

test('a high shot, and one down the middle, are what they were', () => {
  for (const l of ALONE)
    for (const shot of [[2.1, 1.7, 0, 24], [-2.1, 1.5, 3, 22], [0.3, 0.3, 0, 24]] as Shot[]) expect(play(l, shot, true).end, `play ${l.id}`).toBe(play(l, shot, false).end);
});

test('the foot is at the ball as they meet, the hands are on the ground first, and it ends standing', () => {
  const l = ALONE.find((one) => play(one, [2.2, 0.3, 3, 22], true).end === 'wheel')!;
  for (const side of [1, -1]) {
    const { m, said, met, end } = play(l, [2.2 * side, 0.3, 3 * side, 22], true);
    if (end !== 'wheel') continue;
    const w = m.keeper!.dive!.wheel!,
      at = wheelAt(w, 0),
      leg = 0.8 * w.size;
    expect(Math.abs(at.x - side * leg * Math.sin(at.round) - met[0])).toBeLessThan(0.15);
    expect(Math.abs(at.y - leg * Math.cos(at.round) - met[1])).toBeLessThan(0.15);
    const kinds = said.map((e) => e.kind);
    expect(kinds.indexOf('hands')).toBeGreaterThan(-1);
    expect(kinds.indexOf('hands')).toBeLessThan(kinds.indexOf('save'));
    expect(wheelAt(w, 1)).toMatchObject({ round: Math.PI * 2, after: 1 });
    expect(m.keeper!.at.y).toBeCloseTo(0, 5);
    // And the ball goes away from the goal.
    expect(m.ball.p.z).toBeGreaterThan(2);
  }
});

test('to look ahead moves nothing: a goal of whoever still has it to come is the same goal, here and on another phone', () => {
  for (const l of ALONE.slice(0, 12)) {
    const shot: Shot = [2.1, 1.7, 2, 24];
    const [a, b] = [play(l, shot, true, 1.3), play(l, shot, false, 1.3)];
    expect(a.m.ball.p.toArray()).toEqual(b.m.ball.p.toArray());
    expect(a.said).toEqual(b.said);
    if (a.end !== 'goal') continue;
    let end = '';
    const seen = new Match(l, (e) => void ((e.kind === 'goal' || e.kind === 'miss') && (end ||= e.kind)));
    seen.script = cues(pack(l, 1, a.m.drawn).lines);
    for (let i = 0; i < 3000 && !end; i++) seen.step(1 / 120);
    expect(end).toBe('goal');
  }
});
