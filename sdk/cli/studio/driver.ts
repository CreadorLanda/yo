import type { Driver, PhoneSays, PhoneSet } from '../src/play/driver.ts';
import { differs } from './differs.ts';
import { filmOf } from './frames.ts';
import { host } from './host.ts';
import { clearLines, lines, stepsOf } from './lines.ts';
import { luckFrom } from './luck.ts';
import { change, clear, invite, phones, setCount } from './phones/all.ts';
import { clear as clearScores, top } from './phones/boards.ts';
import { colourOf } from './phones/people.ts';
import { table, together } from './phones/game-phone.ts';
import type { Phone } from './phones/phone.ts';
import { BODY } from './phones/phone-view.tsx';
import { AROUND } from './phones/stage.tsx';
import { ui } from './ui.ts';

/**
 * What the command line does in this page when there is nobody in front of it:
 * for `zwo test` and for `zwo mcp`. Everything here is something that a person can
 * do with the buttons, and it answers with plain JSON.
 */
const one = (id: number): Phone => {
  const phone = phones.get().list.find((p) => p.id === id);
  if (!phone) throw new Error(`There is no phone ${id}. There are ${phones.get().list.length}`);
  return phone;
};
/** In a picture of all of them, how many stand side by side. */
const ACROSS = 4;
const frame = () => new Promise<void>((done) => requestAnimationFrame(() => done()));

function says(p: Phone): PhoneSays {
  const { open, painted, openedIn, trouble, call, fallen, watches, asked } = p.now.get();
  const seconds = filmOf(p.id).get().seconds;
  const last = seconds.at(-1);
  return {
    id: p.id,
    name: p.name,
    host: p.host,
    colour: colourOf(p.id, false),
    set: p.set.get(),
    open,
    folder: p.folder,
    wants: host.get().round?.folder ?? '',
    painted,
    openedIn,
    trouble,
    call: call !== null,
    fallen: fallen !== null,
    watches,
    asks: asked && { what: asked.what, ...(asked.what === 'share' ? { card: asked.play } : {}) },
    frames: last
      ? {
          fps: last.fps,
          worst: Math.max(...seconds.map((s) => s.worst)),
          long: seconds.reduce((n, s) => n + s.long, 0),
          memory: filmOf(p.id).get().memory,
        }
      : null,
    kept: p.box.get().all,
    room: table.seenBy(p.id),
  };
}

const driver: Driver = {
  async phones(count, set, alone) {
    if (count !== undefined) setCount(count, alone);
    if (set) change(set);
    await frame();
    return phones.get().list.map(says);
  },
  /** As if the Studio had just been opened by somebody who never had: no phones, nothing kept, nobody in a room. */
  async reset() {
    clear();
    clearLines();
    clearScores();
    together.set({ yes: true });
    table.random = luckFrom(1);
    ui.set({ picked: null });
    await frame();
  },
  scores: (id, board) => top(board ?? undefined, id).map(({ rank, name, score, me }) => ({ rank, name, score, me })),
  together: (yes) => together.set({ yes }),
  says: (id) => says(one(id)),
  set: (id, more: Partial<PhoneSet>) => one(id).set.set(more),
  fall: (id, ms) => one(id).fall(ms),
  ring: (id) => one(id).ring(),
  hangUp: (id) => one(id).hangUp(),
  leave: (id) => one(id).leave(),
  enter: (id, start) => one(id).enter(start ?? null),
  reload: (id) => one(id).again(),
  watch: (id, yes) => one(id).watch(yes),
  keep: (id, key, value) => one(id).keeps(key, value),
  answer(id, yes) {
    const phone = one(id);
    const invites = phone.now.get().asked?.what === 'invite';
    const play = phone.answer(yes);
    if (yes && invites) invite(phone);
    if (play) for (const p of phones.get().list) if (p !== phone) p.gets({ from: phone.name, play });
    return play;
  },
  touch: (id, type, x, y) => one(id).touched(type, x, y),
  /** Where on this page the screen of a phone is, for a finger to find it. */
  where(id) {
    const box = document.querySelector(`[data-phone="${id}"]`)!.getBoundingClientRect();
    return { x: box.x, y: box.y, width: box.width, height: box.height, scale: box.width / one(id).screen.w };
  },
  size() {
    const all = phones.get().list.map((p) => p.screen);
    const rows: (typeof all)[] = [];
    for (let i = 0; i < all.length; i += ACROSS) rows.push(all.slice(i, i + ACROSS));
    const wide = rows.map((r) => r.reduce((n, s) => n + s.w + BODY * 2, AROUND.gap * (r.length + 1)));
    const tall = rows.map((r) => Math.max(...r.map((s) => s.h)) + BODY * 2 + AROUND.under);
    return { width: Math.ceil(Math.max(480, ...wide)), height: Math.ceil(tall.reduce((n, h) => n + h, AROUND.between * (rows.length + 1))) };
  },
  async lines(since = 0) {
    // What was just written is on its way here for a moment.
    await new Promise((r) => setTimeout(r, 40));
    const rows = lines.get().rows.filter((r) => r.n > since && r.level !== 'note');
    return Promise.all(
      rows.map(async ({ n, level, text, times, from, ...row }) => {
        const steps = await stepsOf(row);
        const at = steps.find((s) => s.spot && !/node_modules|packages\/(games|mod)\/dist/.test(s.spot.file)) ?? steps[0];
        return {
          n,
          level,
          text,
          times,
          phones: [...from],
          ...(at ? { at: { file: at.spot?.file ?? at.at, line: at.spot?.line ?? at.line, around: at.spot?.around } } : {}),
        };
      }),
    );
  },
  differs,
  async world(file, how) {
    const editor = '/world.js';
    const { see } = (await import(editor)) as typeof import('./world/index.tsx');
    return see(file, how);
  },
  async studio() {
    const { round, problems, findings, manifest, busy } = host.get();
    return { round, problems, findings, manifest, busy };
  },
};

export function begin(): void {
  Object.assign(window, { zwoDriver: driver });
}
