/**
 * The pictures of the templates of "zwo new" for filters (sdk/cli/templates):
 * the table of colours of `filter-lut`, one that changes nothing beside it to
 * begin another from, and the woven band of `filter-frame`.
 *
 *   bun scripts/lens-templates.ts
 */
import { writeFileSync } from 'node:fs';

import { TABLE, tableOf, UNTOUCHED } from '@/data/lens/develop';
import { writePng } from '@/data/lens/png';

const at = (name: string) => `../sdk/cli/templates/${name}`;

const strip = ({ points, width, height }: ReturnType<typeof tableOf>) => writePng(points, width, height);
writeFileSync(at('filter-lut/look.png'), strip(tableOf({ ...UNTOUCHED, light: 0.08, contrast: 0.16, highlights: -0.3, shadows: 0.22, warmth: 0.38, tint: 0.06, colour: 0.12, fade: 0.22, curve: [0.02, 0.24, 0.52, 0.77, 0.98] })));
writeFileSync(at('filter-lut/tools/neutral.png'), strip(tableOf(UNTOUCHED)));
console.log(`tables of ${TABLE}`);

/** One repeat of the band: diamonds in steps, as a loom makes them, between two rows of teeth. */
const [WIDE, HIGH] = [192, 144];
const CLOTH = { ground: [28, 24, 38], clay: [188, 74, 40], sun: [232, 164, 48], bone: [240, 228, 206] } as const;
const cell = 8;
const points = new Uint8Array(WIDE * HIGH * 3);
for (let y = 0; y < HIGH; y++) {
  for (let x = 0; x < WIDE; x++) {
    const [i, j] = [Math.floor(x / cell), Math.floor(y / cell)];
    const [across, down] = [WIDE / cell, HIGH / cell];
    let of: keyof typeof CLOTH = 'ground';
    const far = Math.abs((i % 12) - 5.5) + Math.abs(j - (down - 1) / 2);
    if (far < 2) of = 'bone';
    else if (far < 4) of = 'clay';
    else if (far < 6) of = 'sun';
    else if (far < 7) of = 'clay';
    if (j < 3 || j >= down - 3) {
      const row = j < 3 ? j : down - 1 - j;
      of = row === 0 ? 'clay' : (i + (row === 1 ? 0 : 1)) % 3 === 0 || (row === 1 && (i + 2) % 3 === 0) ? 'bone' : row === 2 ? 'ground' : 'clay';
    }
    // The thread goes over and under, and catches the light in turn.
    const thread = (x + y * (Math.floor(x / 2) % 2 ? 1 : 3)) % 4 < 2 ? 1.05 : 0.93;
    points.set(CLOTH[of].map((v) => Math.min(255, Math.round(v * thread))), (y * WIDE + x) * 3);
    if (across % 12) throw new Error('the band does not repeat');
  }
}
writeFileSync(at('filter-frame/band.png'), writePng(points, WIDE, HIGH));
