import { readWorld } from '../../../world/src/format.ts';
import { PIECES } from '../../../world/src/pieces/index.ts';
import type { Finding } from '../types.ts';
import { Doc } from './doc.ts';
import { hangs, Reach } from './reach.ts';
import { Shapes, Space } from './space.ts';
import { atOnce, outOfReach } from './wrong.ts';

/** So many of the same are enough to know. */
const PER_RULE = 5;

/**
 * What `zwo check` says of a world: what its reader left out or took as another thing, in the words of the editor, and with
 * `walk` what nobody gets to as well. The server takes a world whatever is in it, so none of this is ever an error.
 */
export async function lookAt(text: string, file: string, { hands = false, walk = true, code }: { hands?: boolean; walk?: boolean; code?: string } = {}): Promise<Finding[]> {
  const read = readWorld(text, PIECES, { code });
  const out = read.findings.map(({ rule, level, line, message, fix }): Finding => ({ rule: `world.${rule}`, level: level === 'error' ? 'warning' : 'hint', path: file, line, spot: { file, line: line || 1, column: 1 }, message, fix }));
  if (!walk || read.findings.some((f) => f.rule === 'json.broken' || f.rule === 'file.big' || f.rule === 'file.kind')) return out;
  hangs(hands);
  const doc = new Doc(text);
  const space = await Space.open(doc, new Shapes(PIECES));
  try {
    const reach = new Reach(space);
    for (const _ of reach.run());
    const lines = text.split('\n');
    const seen = new Map<string, number>();
    for (const it of [...atOnce(space, 'en'), ...outOfReach(space, reach)]) {
      const n = (seen.get(it.rule) ?? 0) + 1;
      seen.set(it.rule, n);
      // The reader has said it already.
      if (n > PER_RULE || out.some((f) => f.rule === `world.${it.rule}`)) continue;
      const line = it.line || (it.ids[0] ? lines.findIndex((l) => new RegExp(`"id"\\s*:\\s*"${it.ids[0]}"`).test(l)) + 1 : 0);
      out.push({ rule: `world.${it.rule}`, level: it.level === 'hint' ? 'hint' : 'warning', path: file, line, spot: { file, line: line || 1, column: 1 }, message: it.say, fix: it.fix?.say ? { pt: `No Studio, em Mundo: ${it.fix.say.pt.toLowerCase()}.`, en: `In the Studio, in World: ${it.fix.say.en.toLowerCase()}.` } : { pt: 'Vê-o no Studio, em Mundo.', en: 'See it in the Studio, in World.' } });
    }
  } finally {
    space.close();
  }
  return out;
}
