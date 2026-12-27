/** What `structuredClone` is in a browser, for what a mod has: the engine does not bring one. */
export function clone(v: unknown, made: Map<object, unknown> = new Map()): unknown {
  if (typeof v === 'function' || typeof v === 'symbol') throw new TypeError(`A ${typeof v} cannot be copied.`);
  if (typeof v !== 'object' || v === null) return v;
  if (made.has(v)) return made.get(v);
  const keep = <T extends object>(it: T): T => {
    made.set(v, it);
    return it;
  };
  if (v instanceof Date) return keep(new Date(v.getTime()));
  if (v instanceof RegExp) return keep(new RegExp(v.source, v.flags));
  if (v instanceof ArrayBuffer) return keep(v.slice(0));
  if (ArrayBuffer.isView(v)) return keep(new (v.constructor as new (from: unknown) => object)(v instanceof DataView ? v.buffer.slice(0) : v));
  if (v instanceof Map) {
    const it = keep(new Map());
    for (const [k, x] of v) it.set(clone(k, made), clone(x, made));
    return it;
  }
  if (v instanceof Set) {
    const it = keep(new Set());
    for (const x of v) it.add(clone(x, made));
    return it;
  }
  if (v instanceof Error) return keep(Object.assign(new Error(v.message), { name: v.name, stack: v.stack }));
  const it = keep(Array.isArray(v) ? new Array(v.length) : {}) as Record<string, unknown>;
  for (const k of Object.keys(v)) it[k] = clone((v as Record<string, unknown>)[k], made);
  return it;
}
