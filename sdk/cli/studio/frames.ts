import { hearWords, host } from './host.ts';
import { each } from './phones/all.ts';
import { REAL } from './phones/people.ts';
import { store, type Store } from './store.ts';

/** One second of a game: how many pictures it drew, the longest wait between two, and how many were long. */
export type Second = { at: number; fps: number; worst: number; long: number };
export type Film = { seconds: readonly Second[]; memory: number | null };

/** What is shown: the last minute. */
export const MINUTE = 60;
/** From here on an eye notices that a picture was late. */
export const LATE = 50;

const films = new Map<number, Store<Film>>();
export function filmOf(id: number): Store<Film> {
  let it = films.get(id);
  if (!it) films.set(id, (it = store<Film>({ seconds: [], memory: null })));
  return it;
}

export function begin(): void {
  hearWords((word) => {
    if (word.type !== 'device' || word.said.kind !== 'frames') return;
    const { fps, worst, long, memory } = word.said;
    const film = filmOf(REAL);
    film.set({ seconds: [...film.get().seconds, { at: Date.now(), fps, worst, long }].slice(-MINUTE), memory: memory ?? film.get().memory });
  });
  // Its line ends with the session.
  let there = false;
  host.hear(() => {
    const { device } = host.get();
    if (there && !device) films.get(REAL)?.set({ seconds: [], memory: null });
    there = !!device;
  });
  each((phone) => {
    const film = filmOf(phone.id);
    let folder = '';
    phone.tellsFrames = ({ fps, worst, long, memory }) => {
      // A new version starts a new line: what the old one did says nothing of it.
      const seconds = folder === phone.folder ? film.get().seconds : [];
      folder = phone.folder;
      film.set({ seconds: [...seconds, { at: Date.now(), fps, worst, long }].slice(-MINUTE), memory: memory ?? film.get().memory });
    };
    return () => {
      phone.tellsFrames = null;
      films.delete(phone.id);
    };
  });
}

/** The line of the minute, in a box: tight on top while there are sixty pictures, hanging where there are fewer. */
export function lineOf(seconds: readonly Second[], w: number, h: number, most = 60): { d: string; end: { x: number; y: number } } | null {
  if (!seconds.length) return null;
  const step = w / (MINUTE - 1);
  const from = w - step * (seconds.length - 1);
  const at = seconds.map((s, i) => ({ x: from + i * step, y: h * (1 - Math.min(1, s.fps / most)) }));
  const n = (v: number) => String(Math.round(v * 10) / 10);
  let d = `M${n(at[0].x)} ${n(at[0].y)}`;
  for (let i = 1; i < at.length; i++) {
    const mid = (at[i - 1].x + at[i].x) / 2;
    d += `C${n(mid)} ${n(at[i - 1].y)} ${n(mid)} ${n(at[i].y)} ${n(at[i].x)} ${n(at[i].y)}`;
  }
  return { d, end: at[at.length - 1] };
}
