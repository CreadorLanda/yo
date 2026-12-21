/**
 * Choosing which part of a video becomes the story (#535).
 *
 * A story plays for at most five minutes. The person picks the stretch and
 * the file that is uploaded is that stretch; a longer clip with no stretch
 * chosen is cut into five-minute parts, one story each (`autoCuts`).
 *
 * Pure, so the rules (never shorter than a second, never longer than the
 * story, the handles never crossing) are tested without a device.
 */

export const MIN_TRIM_MS = 1000;
export const MAX_TRIM_MS = 300_000;

export type TrimRange = { startMs: number; endMs: number };

/**
 * From the start, as much as a story can hold. `maxMs` is for a shorter
 * thing cut the same way, like a wink (#680).
 */
export function initialRange(totalMs: number, maxMs: number = MAX_TRIM_MS): TrimRange {
  return { startMs: 0, endMs: Math.min(Math.max(0, totalMs), maxMs) };
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/**
 * Move the left handle. It stays at least a second before the right one;
 * pulling it further left than 30 s away drags the right handle along, so
 * the stretch never outgrows the story.
 */
export function moveStart(range: TrimRange, startMs: number, totalMs: number, maxMs: number = MAX_TRIM_MS): TrimRange {
  const min = Math.min(MIN_TRIM_MS, totalMs);
  const start = clamp(Math.round(startMs), 0, Math.max(0, totalMs - min));
  let end = Math.max(range.endMs, start + min);
  if (end - start > maxMs) end = start + maxMs;
  return { startMs: start, endMs: Math.min(end, totalMs) };
}

/** Move the right handle, with the same rules mirrored. */
export function moveEnd(range: TrimRange, endMs: number, totalMs: number, maxMs: number = MAX_TRIM_MS): TrimRange {
  const min = Math.min(MIN_TRIM_MS, totalMs);
  const end = clamp(Math.round(endMs), min, totalMs);
  let start = Math.min(range.startMs, end - min);
  if (end - start > maxMs) start = end - maxMs;
  return { startMs: Math.max(0, start), endMs: end };
}

/** Nothing to cut: the whole clip, already short enough. */
export function isWholeClip(range: TrimRange, totalMs: number): boolean {
  return range.startMs <= 0 && range.endMs >= totalMs - 1 && totalMs <= MAX_TRIM_MS;
}

/** Whether a clip is longer than a story can hold, so cutting is not optional. */
export function needsTrim(totalMs: number): boolean {
  return totalMs > MAX_TRIM_MS;
}

/**
 * The consecutive parts a clip longer than a story is cut into: full
 * five-minute parts, then what is left (10 min is 5 + 5, 11 min is 5 + 5 + 1).
 * A leftover under a second is too short to be a story and is dropped. A clip
 * that fits is one part.
 */
export function autoCuts(totalMs: number): TrimRange[] {
  const total = Math.max(0, Math.round(totalMs));
  if (total <= MAX_TRIM_MS) return [{ startMs: 0, endMs: total }];
  const out: TrimRange[] = [];
  for (let start = 0; start < total; start += MAX_TRIM_MS) {
    const end = Math.min(total, start + MAX_TRIM_MS);
    if (end - start >= MIN_TRIM_MS) out.push({ startMs: start, endMs: end });
  }
  return out;
}

/** `0:07.5` for the handles' labels. */
export function clockLabel(ms: number): string {
  const total = Math.max(0, ms) / 1000;
  const m = Math.floor(total / 60);
  const s = total - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
