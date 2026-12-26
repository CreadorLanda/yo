/**
 * QR codes (ISO/IEC 18004), as much of them as a link needs: bytes, the level
 * that survives 15% of damage, and up to 213 letters. Pure: the terminal and the
 * page of the Studio both draw them.
 */

/** For each version from 1 on: how many bytes repair each block, and how many blocks there are. */
const REPAIR = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
const BLOCKS = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
/** How the level is written in the code itself. */
const LEVEL_M = 0;

const sizeOf = (version: number) => 17 + version * 4;
/** The bytes that a version holds, those that repair it included. */
function wholeOf(version: number): number {
  const marks = version < 2 ? 0 : Math.floor(version / 7) + 2;
  const bits = (16 * version + 128) * version + 64 - (marks ? (25 * marks - 10) * marks - 55 : 0) - (version >= 7 ? 36 : 0);
  return bits >> 3;
}
const holds = (version: number) => wholeOf(version) - REPAIR[version - 1] * BLOCKS[version - 1];

// The arithmetic of a field of 256: what a scratch took away is found again by it.
const POWER = new Uint8Array(512);
const LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) {
  POWER[i] = POWER[i + 255] = x;
  LOG[x] = i;
  x = (x << 1) ^ (x & 0x80 ? 0x11d : 0);
}
const times = (a: number, b: number) => (a && b ? POWER[LOG[a] + LOG[b]] : 0);

function repairOf(data: readonly number[], count: number): number[] {
  let by = [1];
  for (let i = 0; i < count; i++) by = [...by, 0].map((v, k) => v ^ (k ? times(by[k - 1], POWER[i]) : 0));
  const left = [...data, ...Array<number>(count).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const first = left[i];
    if (first) by.forEach((v, k) => (left[i + k] ^= times(v, first)));
  }
  return left.slice(data.length);
}

function bytesOf(text: string): { version: number; all: number[] } {
  const data = [...new TextEncoder().encode(text)];
  const version = BLOCKS.findIndex((_, i) => data.length + (i + 1 < 10 ? 2 : 3) <= holds(i + 1)) + 1;
  if (!version) throw new RangeError('This is too long for a QR code');
  const bits: number[] = [];
  const put = (value: number, count: number) => {
    for (let i = count - 1; i >= 0; i--) bits.push((value >> i) & 1);
  };
  put(4, 4);
  put(data.length, version < 10 ? 8 : 16);
  data.forEach((b) => put(b, 8));
  const room = holds(version) * 8;
  put(0, Math.min(4, room - bits.length));
  while (bits.length % 8) bits.push(0);
  for (let pad = 0xec; bits.length < room; pad ^= 0xec ^ 0x11) put(pad, 8);
  const whole = Array.from({ length: bits.length / 8 }, (_, i) => bits.slice(i * 8, i * 8 + 8).reduce((n, b) => (n << 1) | b, 0));

  // In blocks, the last ones a byte longer, and then one byte of each in turn.
  const count = BLOCKS[version - 1];
  const short = Math.floor(whole.length / count);
  const longer = whole.length % count;
  const blocks: number[][] = [];
  for (let i = 0, at = 0; i < count; i++) {
    const long = short + (i >= count - longer ? 1 : 0);
    blocks.push(whole.slice(at, at + long));
    at += long;
  }
  const repairs = blocks.map((b) => repairOf(b, REPAIR[version - 1]));
  const all: number[] = [];
  for (let i = 0; i <= short; i++) for (const b of blocks) if (i < b.length) all.push(b[i]);
  for (let i = 0; i < REPAIR[version - 1]; i++) for (const r of repairs) all.push(r[i]);
  return { version, all };
}

const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/** How hard a camera would find it: runs of one colour, squares, what looks like a corner, too dark or too light. */
function badness(grid: readonly boolean[][]): number {
  const size = grid.length;
  let bad = 0;
  const lines = [...grid, ...grid.map((_, x) => grid.map((row) => row[x]))];
  for (const line of lines) {
    for (let i = 0, run = 0; i < size; i++) {
      run = i && line[i] === line[i - 1] ? run + 1 : 1;
      if (run === 5) bad += 3;
      else if (run > 5) bad++;
    }
    const said = line.map((v) => (v ? '1' : '0')).join('');
    for (const corner of ['10111010000', '00001011101']) for (let at = said.indexOf(corner); at >= 0; at = said.indexOf(corner, at + 1)) bad += 40;
  }
  let dark = 0;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      if (grid[y][x]) dark++;
      if (x && y && grid[y][x] === grid[y - 1][x] && grid[y][x] === grid[y][x - 1] && grid[y][x] === grid[y - 1][x - 1]) bad += 3;
    }
  return bad + Math.floor(Math.abs((dark * 20) / (size * size) - 10)) * 10;
}

/** The code of a text: rows of dark (true) and light, with no margin. A camera wants four more around it. */
export function qrOf(text: string): boolean[][] {
  const { version, all } = bytesOf(text);
  const size = sizeOf(version);
  const grid = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const fixed = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const set = (x: number, y: number, dark: boolean) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    grid[y][x] = dark;
    fixed[y][x] = true;
  };

  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  for (const [cx, cy] of [
    [3, 3],
    [size - 4, 3],
    [3, size - 4],
  ])
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const far = Math.max(Math.abs(dx), Math.abs(dy));
        set(cx + dx, cy + dy, far !== 2 && far !== 4);
      }
  if (version > 1) {
    const count = Math.floor(version / 7) + 2;
    const step = Math.ceil((size - 13) / (count * 2 - 2)) * 2;
    const at = [6, ...Array.from({ length: count - 1 }, (_, i) => size - 7 - (count - 2 - i) * step)];
    for (const [i, y] of at.entries())
      for (const [j, x] of at.entries()) {
        if ((!i && !j) || (!i && j === count - 1) || (i === count - 1 && !j)) continue;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
  }
  const written = (value: number, by: number, count: number) => {
    let left = value;
    for (let i = 0; i < count; i++) left = (left << 1) ^ ((left >> (count - 1)) * by);
    return (value << count) | left;
  };
  const format = (mask: number) => {
    const bits = written((LEVEL_M << 3) | mask, 0x537, 10) ^ 0x5412;
    const bit = (i: number) => ((bits >> i) & 1) === 1;
    for (let i = 0; i < 6; i++) set(8, i, bit(i));
    set(8, 7, bit(6));
    set(8, 8, bit(7));
    set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
    set(8, size - 8, true);
  };
  format(0);
  if (version >= 7) {
    const bits = written(version, 0x1f25, 12);
    for (let i = 0; i < 18; i++) {
      const [a, b] = [size - 11 + (i % 3), Math.floor(i / 3)];
      set(a, b, ((bits >> i) & 1) === 1);
      set(b, a, ((bits >> i) & 1) === 1);
    }
  }

  // Up and down in columns of two, from the right, around everything that has its place.
  let n = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let i = 0; i < size; i++)
      for (const x of [right, right - 1]) {
        const y = ((right + 1) & 2) === 0 ? size - 1 - i : i;
        if (fixed[y][x] || n >= all.length * 8) continue;
        grid[y][x] = ((all[n >> 3] >> (7 - (n & 7))) & 1) === 1;
        n++;
      }
  }

  let best: { bad: number; grid: boolean[][] } | null = null;
  const before = grid.map((row) => [...row]);
  for (const [i, mask] of MASKS.entries()) {
    before.forEach((row, y) => row.forEach((v, x) => !fixed[y][x] && (grid[y][x] = v !== mask(x, y))));
    format(i);
    const bad = badness(grid);
    if (!best || bad < best.bad) best = { bad, grid: grid.map((row) => [...row]) };
  }
  return best!.grid;
}

/** The same in letters, two rows in each line, for a terminal. Dark on light whatever the terminal is, or no camera reads it. */
export function qrLines(text: string, margin = 2): string[] {
  const grid = qrOf(text);
  const wide = grid.length + margin * 2;
  const at = (x: number, y: number) => !!grid[y - margin]?.[x - margin];
  return Array.from({ length: Math.ceil(wide / 2) }, (_, i) => {
    const line = Array.from({ length: wide }, (_, x) => [' ', '▄', '▀', '█'][(at(x, i * 2) ? 2 : 0) + (at(x, i * 2 + 1) ? 1 : 0)]).join('');
    return `\x1b[48;5;231m\x1b[38;5;16m${line}\x1b[0m`;
  });
}
