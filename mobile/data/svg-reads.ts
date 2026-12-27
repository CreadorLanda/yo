/**
 * Whether a drawing is well formed: every tag closed, and no attribute said
 * twice in one. Skia reads SVG strictly, gives nothing for one that is not,
 * and takes the whole app down when that nothing is painted. What draws SVG
 * as views lets both pass, so neither is seen until then.
 */
export function svgReads(svg: string): boolean {
  const open: string[] = [];
  let end = 0;
  for (const tag of svg.matchAll(/<(\/?)([a-zA-Z][\w:.-]*)((?:\s+[\w:.-]+\s*=\s*(?:"[^"<]*"|'[^'<]*'))*)\s*(\/?)>/g)) {
    if (/[<>]/.test(svg.slice(end, tag.index))) return false;
    end = tag.index + tag[0].length;
    if (tag[1]) {
      if (open.pop() !== tag[2]) return false;
      continue;
    }
    const said = new Set<string>();
    for (const [, name] of tag[3].matchAll(/([\w:.-]+)\s*=\s*(?:"[^"]*"|'[^']*')/g)) {
      if (said.has(name)) return false;
      said.add(name);
    }
    if (!tag[4]) open.push(tag[2]);
  }
  return end > 0 && open.length === 0 && !/[<>]/.test(svg.slice(end));
}
