import { expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import type { Ball, MatchEvent } from '../data/bowling/match';

/**
 * The lane and the match as they run: one thread for the app, one for what is
 * drawn, and a clock of their own. The physics, the match and the film are the
 * real ones; only what a phone brings is replaced.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Job = { t: number; n: number; on: 'ui' | 'js'; run: () => void; dead?: boolean };
let now = 0;
let count = 0;
let onUI = false;
let jsFree = 0;
let jsTask = 1;
let jobs: Job[] = [];
let toUI: (() => void)[] = [];
const FRAME = 1000 / 60;
const post = (t: number, on: Job['on'], run: () => void) => {
  const job: Job = { t, n: (count += 1), on, run };
  jobs.push(job);
  return job;
};
const fromUI = (run: () => void) => void (onUI ? run() : toUI.push(run));
const { setTimeout: realSet, clearTimeout: realClear } = globalThis;

/** Lets everything due until then happen, in order. */
function until(end: number) {
  for (;;) {
    jobs = jobs.filter((j) => !j.dead).sort((a, b) => a.t - b.t || a.n - b.n);
    const job = jobs[0];
    if (!job || job.t > end) break;
    if (job.on === 'js' && job.t < jsFree) {
      job.t = jsFree;
      continue;
    }
    jobs.shift();
    now = Math.max(now, job.t);
    if (job.on === 'ui') {
      onUI = true;
      job.run();
      onUI = false;
      continue;
    }
    globalThis.setTimeout = ((f: () => void, ms = 0) => post(now + Math.max(1, ms), 'js', f)) as never;
    globalThis.clearTimeout = ((j?: Job) => { if (j && typeof j === 'object') j.dead = true; }) as never;
    act(() => job.run());
    globalThis.setTimeout = realSet;
    globalThis.clearTimeout = realClear;
    jsFree = now + jsTask;
    const batch = toUI;
    toUI = [];
    if (batch.length) post(jsFree + 1, 'ui', () => batch.forEach((f) => f()));
  }
  now = end;
}

type Loop = { cb: (i: { timeSincePreviousFrame: number | null }) => void; active: boolean; last: number | null };
const loops = new Map<number, Loop>();
function frame() {
  for (const l of loops.values()) {
    if (!l.active) continue;
    const passed = l.last === null ? null : now - l.last;
    l.last = now;
    l.cb({ timeSincePreviousFrame: passed });
  }
  post(now + FRAME, 'ui', frame);
}

let air: import('node:events').EventEmitter | null = null;
const wired: { bytes: Uint8Array; sure: boolean }[] = [];
mock.module('../hooks/use-chat-voice', () => ({ useChatVoice: () => ({ talks: () => false, open: () => false, room: air }) }));
mock.module('react-native-reanimated', () => ({
  useSharedValue: (init: unknown) => {
    const made = React.useRef<{ value: unknown } | null>(null);
    if (!made.current) {
      let v = init;
      made.current = { get value() { return v; }, set value(x) { fromUI(() => { v = x; }); } };
    }
    return made.current;
  },
  useDerivedValue: (f: unknown) => ({ f }),
  withTiming: (v: unknown) => v,
  runOnJS: (f: (...a: unknown[]) => void) => (...a: unknown[]) => post(now + 0.5, 'js', () => f(...a)),
  useFrameCallback: (cb: Loop['cb'], auto: boolean) => {
    const made = React.useRef<{ id: number; isActive: boolean; setActive: (on: boolean) => void } | null>(null);
    if (!made.current) {
      const self = {
        id: -1,
        isActive: auto,
        setActive(on: boolean) {
          self.isActive = on;
          const { id } = self;
          fromUI(() => {
            const l = loops.get(id);
            if (!l) return;
            if (on && !l.active) l.last = null;
            l.active = on;
          });
        },
      };
      made.current = self;
    }
    React.useEffect(() => {
      const self = made.current!;
      const id = (count += 1);
      self.id = id;
      fromUI(() => loops.set(id, { cb, active: false, last: null }));
      self.setActive(self.isActive);
      return () => fromUI(() => loops.delete(id));
    }, [cb, auto]);
    return made.current;
  },
}));

type Hand = Record<'_enabled' | '_onBegin' | '_onUpdate' | '_onEnd', never> & Record<string, (e?: object) => void>;
const hands: Record<string, Hand> = {};
const hand = (name: string) => {
  const self = {} as Record<string, unknown>;
  for (const k of ['enabled', 'maxPointers', 'minDistance', 'onBegin', 'onUpdate', 'onEnd']) self[k] = (v: unknown) => { self[`_${k}`] = v; return self; };
  return (hands[name] = self as Hand);
};
mock.module('react-native-gesture-handler', () => ({
  Gesture: { Pan: () => hand('pan'), Tap: () => hand('tap'), Simultaneous: () => ({}) },
  GestureDetector: ({ children }: { children: React.ReactNode }) => children,
}));
mock.module('@shopify/react-native-skia', () => ({ Canvas: 'Canvas', Fill: 'Fill', Shader: 'Shader', Skia: { RuntimeEffect: { Make: () => ({}) } } }));
mock.module('expo-haptics', () => ({ impactAsync: async () => {}, notificationAsync: async () => {}, ImpactFeedbackStyle: {}, NotificationFeedbackType: {} }));
mock.module('react-native', () => ({
  View: 'View', Text: 'Text', Pressable: 'Pressable', PixelRatio: { get: () => 3 },
  Platform: { OS: 'android', select: (o: Record<string, unknown>) => o.default },
  StyleSheet: { create: (s: object) => s, absoluteFill: {}, absoluteFillObject: {} },
  AccessibilityInfo: { isReduceMotionEnabled: async () => false, announceForAccessibility: () => {} },
}));
const { tableColors } = await import('../data/play-theme');
const { packTokens, THEME_PACKS } = await import('../data/theme-packs');
const { DEFAULT_LAYOUT } = await import('../data/theme-model');
const table = tableColors(packTokens(THEME_PACKS[0], 'light', false), DEFAULT_LAYOUT, false);
mock.module('../components/play/table-theme', () => ({ useTable: () => table, useTableStyles: (f: (c: typeof table) => object) => f(table) }));
let heard: [number, string][] = [];
mock.module('../data/bowling/sounds', () => ({ crash: () => 'crash', openSounds: () => ({ play: (s: string) => heard.push([now, s]), stop: (s: string) => heard.push([now, `no ${s}`]), close: () => {} }) }));
mock.module('../i18n', () => ({ t: (k: string) => k }));
for (const [file, names] of Object.entries({
  'ui/avatar': ['Avatar'], 'ui/text': ['Text'], 'game/bowling/score-sheet': ['ScoreSheet'], 'game/bowling/seats': ['Seats'], 'game/bowling/lane-unavailable': ['LaneUnavailable'],
}))
  mock.module(`../components/${file}`, () => Object.fromEntries(names.map((n) => [n, () => null])));
mock.module('../data/crypto/prng', () => ({}));
mock.module('../data/dialog-store', () => ({ appAlert: () => {} }));
type Stage = { lane: React.ReactNode; card?: React.ReactNode; footer?: React.ReactNode; title?: string; callout?: { text: string } | null };
let stage = {} as Stage;
mock.module('../components/game/bowling/bowling-stage', () => ({
  BowlingStage: (p: Stage) => { stage = p; return React.createElement(React.Fragment, null, p.lane); },
  StageButton: () => null, StageHint: () => null, StageHow: () => null, StageIcon: () => null, StageTitle: () => null,
}));
let stored: { gameId: string; turn: number; balls: Ball[] } | null = null;
mock.module('../data/bowling/store', () => ({
  loadPendingTurn: async () => stored,
  savePendingTurn: (p: typeof stored) => { stored = p; },
  useBowlingPrefs: () => ({ cloth: 'theme', best: 0 }),
}));
const { BowlingLane } = await import('../components/game/bowling/bowling-lane');
const { BowlingMatch } = await import('../components/game/bowling/bowling-match');

/** A finger on the lane, on the drawing thread. False when it takes none. */
function flick(angle = 0, speed = 1800): boolean {
  const pan = hands.pan as unknown as Record<string, (e?: object) => void>;
  if (!pan._enabled) return false;
  pan._onBegin();
  pan._onUpdate({ translationX: 0, translationY: -30 });
  pan._onEnd({ translationX: Math.sin(angle) * 200, translationY: -30 - Math.cos(angle) * 200, velocityX: Math.sin(angle) * speed, velocityY: -Math.cos(angle) * speed });
  return true;
}
const inJS = (run: () => void) => void post(now, 'js', run);
function clean() {
  now = 0; jobs = []; toUI = []; loops.clear(); jsFree = 0; jsTask = 1; heard = []; stored = null; stage = {} as Stage;
  post(FRAME, 'ui', frame);
}
const RACK = Array<boolean>(10).fill(true);
const isView = (n: { type: unknown; props: Record<string, unknown> }) => n.type === 'View' && !!n.props.onLayout;
const lay = (tree: ReactTestRenderer) =>
  inJS(() => (tree.root.findAll(isView)[0].props.onLayout as (e: object) => void)({ nativeEvent: { layout: { width: 390, height: 844 } } }));

type LaneProps = React.ComponentProps<typeof BowlingLane>;
function openLane(more: Partial<LaneProps> = {}) {
  const log: string[] = [];
  let tree!: ReactTestRenderer;
  const props: LaneProps = {
    cloth: 'theme', standing: RACK, oil: 3.4, enabled: true, demo: null,
    onThrown: (r) => ({ standing: r.knocked.map((k) => !k), party: false, replay: false }),
    onShown: () => log.push('shown'), onDone: () => log.push('done'), onRack: () => {}, ...more,
  };
  const show = (p: Partial<LaneProps> = {}) => inJS(() => tree.update(<BowlingLane {...props} {...p} />));
  inJS(() => { tree = create(<BowlingLane {...props} />); });
  until(2);
  lay(tree);
  until(6);
  return { log, show, width: () => tree.root.findAll((n) => (n.type as unknown) === 'Canvas')[0].props.style[1].width as number, close: () => act(() => tree.unmount()) };
}

test('uma bola largada quando os pinos acabam de assentar chega ao fim', () => {
  for (let at = 1290; at <= 1350; at += 4) {
    clean();
    const lane = openLane();
    jsTask = 12;
    post(at, 'ui', () => flick());
    until(at + 15000);
    expect(lane.log, `largada aos ${at} ms`).toContain('done');
    lane.close();
  }
});

test('saltar a repetição não torna a pista mais grosseira', () => {
  clean();
  const lane = openLane({
    onThrown: () => ({ standing: RACK.map(() => false), party: true, replay: true }),
    onShown: () => post(now + 350, 'ui', () => (hands.tap as unknown as { _onEnd: () => void })._onEnd()),
  });
  const before = lane.width();
  post(2000, 'ui', () => flick());
  until(12000);
  expect(lane.width()).toBe(before);
  lane.close();
});

test('a calha ouve-se quando a bola lá cai, e não quando sai da mão', () => {
  clean();
  const lane = openLane();
  post(2000, 'ui', () => flick(0.25, 1500));
  until(12000);
  const at = heard.find(([, s]) => s === 'gutter')?.[0];
  expect(at).toBeGreaterThan(2200);
  lane.close();
});

test('uma bola que já acertou nos pinos não soa a calha', async () => {
  const { simulateThrow } = await import('../data/bowling/physics');
  const { flickToThrow } = await import('../data/bowling/aim');
  const off = Array.from({ length: 60 }, (_, i) => 0.02 + i * 0.005).find((a) => {
    const input = flickToThrow(0, Math.sin(a) * 200, -Math.cos(a) * 200, Math.sin(a) * 1800, -Math.cos(a) * 1800);
    const r = input && simulateThrow(RACK, input, 3.4);
    return r && r.gutter && r.hitTime > 0;
  });
  expect(off).toBeDefined();
  clean();
  const lane = openLane();
  post(2000, 'ui', () => flick(off));
  until(12000);
  expect(heard.map(([, s]) => s)).toContain('crash');
  expect(heard.map(([, s]) => s)).not.toContain('gutter');
  lane.close();
});

test('pinos novos a meio de uma bola calam-na', () => {
  clean();
  const lane = openLane();
  post(2000, 'ui', () => flick());
  until(2300);
  heard = [];
  lane.show({ standing: [...RACK] });
  until(2400);
  expect(heard.map(([, s]) => s)).toEqual(['no roll']);
  lane.close();
});

// ── A match ────────────────────────────────────────────────────────────────
const start = (more: MatchEvent[] = [], ids = ['me', 'ana']): MatchEvent[] => [
  { action: 'start', gameId: 'G', playerId: ids[0], seats: ids.length },
  ...ids.slice(1).map((playerId): MatchEvent => ({ action: 'join', gameId: 'G', playerId })),
  ...more,
];
async function openMatch(events: MatchEvent[], sent: MatchEvent[]) {
  let tree!: ReactTestRenderer;
  const of = (bowling: MatchEvent[]) => (
    <BowlingMatch bridge={{ meId: 'me', players: ['me', 'ana', 'rui'].map((id) => ({ id, name: id })), bowling, sendBowling: (e: MatchEvent) => sent.push(e) } as never} onPractice={() => {}} />
  );
  inJS(() => { tree = create(of(events)); });
  until(now + 2);
  for (let i = 0; i < 5; i += 1) await act(async () => { await Promise.resolve(); });
  lay(tree);
  until(now + 6);
  return { show: (next: MatchEvent[]) => inJS(() => tree.update(of(next))), close: () => inJS(() => tree.unmount()) };
}
const untilSaid = () => { for (let i = 0; i < 1000 && !stage.callout; i += 1) until(now + 20); };
const X = { x: 0, angle: 0, power: 0.5, hook: 0 };

test('quem fica sozinho com o resultado no ecrã pode jogar a desforra', async () => {
  clean();
  const match = await openMatch(start(), []);
  post(2000, 'ui', () => flick(0.01));
  untilSaid();
  expect(stage.callout).toBeTruthy();
  const left = start([{ action: 'leave', gameId: 'G', playerId: 'ana' }]);
  match.show(left);
  until(now + 5000);
  expect(stage.callout ?? null).toBeNull();
  match.show([...left, { action: 'start', gameId: 'H', playerId: 'me', seats: 2 }, { action: 'join', gameId: 'H', playerId: 'ana' }]);
  until(now + 3000);
  expect(flick()).toBe(true);
  match.close();
  until(now + 10);
});

/** My frame with one ball gone, and the second rolling until it is said what it did. */
async function lastBall(sent: MatchEvent[], ids?: string[]) {
  clean();
  stored = { gameId: 'G', turn: 0, balls: [{ ...X, down: 1 }] };
  const match = await openMatch(start([], ids), sent);
  post(2000, 'ui', () => flick(0.05));
  untilSaid();
  return match;
}

test('fechar a pista com a vez acabada envia-a, uma só vez', async () => {
  const sent: MatchEvent[] = [];
  const match = await lastBall(sent);
  expect(sent).toEqual([]);
  match.close();
  until(now + 5000);
  expect(sent.map((e) => e.action)).toEqual(['turn']);
});

test('a vez vista até ao fim também é enviada uma só vez', async () => {
  const sent: MatchEvent[] = [];
  const match = await lastBall(sent);
  until(now + 8000);
  match.close();
  until(now + 5000);
  expect(sent.map((e) => e.action)).toEqual(['turn']);
});

test('uma vez acabada que ficou por enviar segue quando a pista abre', async () => {
  clean();
  stored = { gameId: 'G', turn: 0, balls: [{ ...X, down: 1 }, { ...X, down: 2 }] };
  const sent: MatchEvent[] = [];
  const match = await openMatch(start(), sent);
  until(now + 3000);
  expect(sent.map((e) => e.action)).toEqual(['turn']);
  match.close();
  until(now + 10);
});

test('a vez leva a mesa como está, e não como estava quando a bola saiu', async () => {
  const sent: MatchEvent[] = [];
  const ids = ['me', 'ana', 'rui'];
  const match = await lastBall(sent, ids);
  match.show(start([{ action: 'leave', gameId: 'G', playerId: 'rui' }], ids));
  until(now + 8000);
  expect(sent).toHaveLength(1);
  expect((sent[0] as { board: { out: string[] } }).board.out).toEqual(['rui']);
  match.close();
  until(now + 10);
});

// ── In direct: what somebody else does on the lane, before their message ─────
const { openLive, sealLive } = await import('../data/bowling/live');
const { EventEmitter } = await import('node:events');
const onAir = () => {
  wired.length = 0;
  air = Object.assign(new EventEmitter(), {
    localParticipant: { publishData: async (bytes: Uint8Array, o: { reliable: boolean }) => void wired.push({ bytes, sure: o.reliable }) },
  });
};
const says = (from: string, live: { turn: number; balls: Ball[]; aim: number }, gameId = 'G') =>
  inJS(() => void air!.emit('dataReceived', sealLive(gameId, live), { identity: from }, 0, 'zwo.bowling'));
const rolls = () => heard.filter(([, s]) => s === 'roll').length;

test('a bola de outra pessoa rola logo que ela a larga, e não volta a rolar com a mensagem', async () => {
  clean();
  onAir();
  const one = { ...X, down: 1 };
  const two = { ...X, down: 2 };
  const match = await openMatch(start([], ['ana', 'me']), []);
  until(3000);
  says('ana', { turn: 0, balls: [], aim: 0.3 });
  until(3400);
  expect(rolls()).toBe(0);
  says('ana', { turn: 0, balls: [one], aim: 0 });
  until(3600);
  expect(rolls()).toBe(1);
  // Dita outra vez, e a mira de antes que chega tarde, não a deitam outra vez.
  says('ana', { turn: 0, balls: [one], aim: 0 });
  says('ana', { turn: 0, balls: [], aim: 0.2 });
  until(16000);
  expect(rolls()).toBe(1);
  says('ana', { turn: 0, balls: [one, two], aim: 0 });
  until(30000);
  expect(rolls()).toBe(2);
  match.show(start([{ action: 'turn', gameId: 'G', playerId: 'ana', turn: 0, balls: [one, two], board: { playerIds: ['ana', 'me'], rolls: [[], []], out: [] } }], ['ana', 'me']));
  until(34000);
  expect(rolls()).toBe(2);
  expect(stage.title).toBe('bowling.your_turn');
  expect(flick()).toBe(true);
  match.close();
  until(now + 10);
});

test('quem chega a meio vê a que falta, e uma mensagem que se adianta não repete a que já se viu', async () => {
  clean();
  onAir();
  const one = { ...X, down: 1 };
  const two = { ...X, down: 2 };
  const match = await openMatch(start([], ['ana', 'me']), []);
  says('ana', { turn: 0, balls: [one], aim: 0 });
  until(16000);
  expect(rolls()).toBe(1);
  match.show(start([{ action: 'turn', gameId: 'G', playerId: 'ana', turn: 0, balls: [one, two], board: { playerIds: ['ana', 'me'], rolls: [[], []], out: [] } }], ['ana', 'me']));
  until(32000);
  expect(rolls()).toBe(2);
  match.close();
  until(now + 10);
});

test('só conta o que diz quem está a jogar, desta partida', async () => {
  clean();
  onAir();
  const one = { ...X, down: 1 };
  const match = await openMatch(start([], ['ana', 'me', 'rui']), []);
  until(3000);
  says('rui', { turn: 0, balls: [one], aim: 0 });
  says('ana', { turn: 0, balls: [one], aim: 0 }, 'H');
  says('ana', { turn: 4, balls: [one], aim: 0 });
  // Dois pinos que já não estavam de pé.
  says('ana', { turn: 0, balls: [one, one], aim: 0 });
  until(8000);
  expect(rolls()).toBe(0);
  match.close();
  until(now + 10);
});

test('a minha mira e a minha bola chegam aos outros, e ninguém sem a partida as lê', async () => {
  clean();
  onAir();
  const match = await openMatch(start(), []);
  until(3000);
  const pan = hands.pan as unknown as Record<string, (e?: object) => void>;
  post(now, 'ui', () => {
    pan._onBegin();
    pan._onUpdate({ translationX: 20, translationY: 0 });
  });
  until(3200);
  const last = () => openLive('G', wired.at(-1)!.bytes);
  expect(last()).toMatchObject({ turn: 0, balls: [] });
  expect(last()!.aim).toBeGreaterThan(0);
  expect(openLive('H', wired.at(-1)!.bytes)).toBeNull();
  expect(Buffer.from(wired.at(-1)!.bytes).toString('latin1')).not.toContain('turn');
  post(now + 100, 'ui', () => flick(0.01));
  until(6000);
  const thrown = wired.filter((w) => openLive('G', w.bytes)!.balls.length === 1);
  expect(thrown[0].sure).toBe(true);
  match.close();
  until(now + 10);
  air = null;
});

/** Two people before me: what the second does may come here before the message of the first. */
const three = ['ana', 'rui', 'me'];
const turnOf = (playerId: string, turn: number, balls: Ball[], played: number[][]): MatchEvent => ({ action: 'turn', gameId: 'G', playerId, turn, balls, board: { playerIds: three, rolls: played, out: [] } });

test('quem joga a seguir não prende a bola que ainda rola aqui', async () => {
  clean();
  onAir();
  const [one, two] = [{ ...X, down: 1 }, { ...X, down: 2 }];
  const match = await openMatch(start([], three), []);
  until(3000);
  says('ana', { turn: 0, balls: [one], aim: 0 });
  until(3400);
  // O Rui já recebeu a vez da Ana. Este telemóvel ainda não.
  says('rui', { turn: 1, balls: [], aim: 0.2 });
  until(16000);
  const ana = turnOf('ana', 0, [one, two], [[], [], []]);
  match.show(start([ana], three));
  until(30000);
  match.show(start([ana, turnOf('rui', 1, [one, two], [[1, 1], [], []])], three));
  until(64000);
  expect(rolls()).toBe(4);
  expect(stage.title).toBe('bowling.your_turn');
  expect(flick()).toBe(true);
  match.close();
  until(now + 10);
});

test('quando alguém sai a meio, a primeira bola de quem joga a seguir vê-se', async () => {
  clean();
  onAir();
  const one = { ...X, down: 1 };
  const match = await openMatch(start([], three), []);
  says('ana', { turn: 0, balls: [one], aim: 0 });
  until(16000);
  expect(rolls()).toBe(1);
  match.show(start([{ action: 'leave', gameId: 'G', playerId: 'ana' }], three));
  until(18000);
  says('rui', { turn: 0, balls: [one], aim: 0 });
  until(32000);
  expect(rolls()).toBe(2);
  match.close();
  until(now + 10);
  air = null;
});
