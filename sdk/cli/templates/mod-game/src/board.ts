import { chat } from '@zwosocial/mod/chat';

/** One line of somebody: points in thousandths of the board, so it is the same on every size of screen. */
export type Line = { by: string; color: number; points: number[] };
export type Board = { lines: Line[] };

export const COLORS = ['#E4572E', '#F2B134', '#2E9E6B', '#2E86AB', '#8E5BBF', '#17171C'] as const;
/** Older lines go when there are more than these: an action carries 16 KB, and what is shared has to stay light. */
const LINES_MOST = 300;
const POINTS_MOST = 400;

export const board = chat.shared('board', {
  start: { lines: [] } as Board,
  do: {
    draw(state, by, color: number, points: number[]) {
      if (!Array.isArray(points) || points.length < 2 || points.length > POINTS_MOST || !COLORS[color]) return;
      state.lines.push({ by: by.id, color, points: points.map((p) => Math.min(1000, Math.max(0, Math.round(Number(p) || 0)))) });
      if (state.lines.length > LINES_MOST) state.lines.shift();
    },
    /** Takes back the last line of whoever asks. */
    undo(state, by) {
      const i = state.lines.map((l) => l.by).lastIndexOf(by.id);
      if (i >= 0) state.lines.splice(i, 1);
    },
    clear(state) {
      state.lines = [];
    },
  },
});

/** Leaves out the points that hardly move, so that a line has tens of them and not hundreds. */
export function lighter(points: readonly number[], least = 7): number[] {
  const out = points.slice(0, 2);
  for (let i = 2; i < points.length; i += 2) {
    const last = i === points.length - 2;
    if (last || Math.hypot(points[i] - out[out.length - 2], points[i + 1] - out[out.length - 1]) >= least) out.push(points[i], points[i + 1]);
  }
  return out.slice(0, POINTS_MOST);
}
