import { atTheEnd, log, safely, say } from './app';

/**
 * Function components and hooks, as in React, for trees that somebody else draws.
 * What comes out is a list of small changes (`ops`), and the app applies them to
 * what it has on the screen:
 *
 *   ['+', id, type, props]    there is a new node
 *   ['=', id, props]          these props of it changed; null takes one away
 *   ['>', id, [ids]]          these are its children now, in this order; 0 is the view
 *   ['-', [ids]]              these are gone, with everything inside them
 *
 * A function in the props stays here. The app gets `true` in its place, and tells
 * when it is to be called.
 */
export type Key = string | number;
export type Props = Record<string, unknown>;
export type Component<P = Props> = (props: P) => Node;
type Provider = { of: Context<unknown> };
type Kind = string | Component | Provider | typeof Fragment;
export type Element = { readonly $: typeof MARK; type: Kind; props: Props; key: Key | null };
export type Node = Element | string | number | boolean | null | undefined | readonly Node[];
export type Context<T> = { Provider: Component<{ value: T; children?: Node }>; initial: T };

const MARK = Symbol('zwo.element');
export const Fragment = Symbol('zwo.fragment');

const isElement = (v: unknown): v is Element => typeof v === 'object' && v !== null && (v as Element).$ === MARK;

export function jsx(type: Kind, props: Props | null, key?: Key): Element {
  if (type === undefined) throw new TypeError('This component is undefined. Look at how it is imported.');
  return { $: MARK, type, props: props ?? {}, key: key ?? null };
}

/** With the children as arguments: for whoever does not write JSX. */
export function h(type: Kind, props: Props | null, ...children: Node[]): Element {
  const { key, ...rest } = props ?? {};
  if (children.length) rest.children = children.length === 1 ? children[0] : children;
  return jsx(type, rest, key as Key | undefined);
}

type Hook = { value?: unknown; deps?: readonly unknown[]; stop?: (() => void) | void; set?: (v: unknown) => void };
type Effect = { inst: Inst; hook: Hook; run: () => void | (() => void) };
type Inst = {
  view: View;
  parent: Inst | null;
  depth: number;
  /** The name of its place among its brothers. */
  slot: string;
  type: Kind | '#';
  props: Props;
  kids: Inst[];
  /** Of what the app draws. 0 for the view itself, and -1 for what only exists here. */
  id: number;
  /** For what the app draws: the children it was last told of. */
  told: number[];
  hooks: Hook[] | null;
  /** Effects of this drawing. They wait for those of what is inside. */
  fresh: Effect[];
  dirty: boolean;
  gone: boolean;
  readers?: Set<Inst>;
};
export type View = { id: number; root: Inst; ops: unknown[][]; nodes: Map<number, Inst>; size: number; leaves: number };

const NODES_MOST = 2000;
/** A component that changes its state each time it is drawn would never end. */
const ROUNDS_MOST = 50;

let ids = 0;
let current: Inst | null = null;
let at = 0;
const views = new Map<number, View>();
let dirty: Inst[] = [];
let effects: Effect[] = [];

const same = (a: Props, b: Props): boolean => {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => Object.is(a[k], b[k]));
};
const sameList = (a: readonly unknown[] | undefined, b: readonly unknown[] | undefined): boolean => !!a && !!b && a.length === b.length && a.every((v, i) => Object.is(v, b[i]));

const HANDLER = /^on[A-Z]/;
/** What the app is told of the props of a node. */
function plain(props: Props): Props {
  const out: Props = {};
  for (const [k, v] of Object.entries(props)) {
    if (k === 'children' || v === undefined) continue;
    if (typeof v !== 'function') out[k] = v;
    else if (HANDLER.test(k)) out[k] = true;
  }
  return out;
}

let turns = 0;
const deepSame = (a: unknown, b: unknown): boolean => Object.is(a, b) || (typeof a === 'object' && typeof b === 'object' && a !== null && b !== null && JSON.stringify(a) === JSON.stringify(b));

type Child = { slot: string; node: Element | string };

/** Every child with the name of its place. Words side by side are one text. */
function flat(node: Node, path: string, out: Child[]): Child[] {
  if (Array.isArray(node)) {
    (node as readonly Node[]).forEach((it, i) => flat(it, `${path}.${isElement(it) && it.key !== null ? `=${it.key}` : i}`, out));
    return out;
  }
  if (node === null || node === undefined || typeof node === 'boolean') return out;
  if (isElement(node)) {
    out.push({ slot: node.key !== null ? `${path.replace(/\.[^.]*$/, '')}.=${node.key}` : path, node });
    return out;
  }
  if (typeof node !== 'string' && typeof node !== 'number') throw new TypeError(`This cannot be drawn: ${typeof node === 'object' ? JSON.stringify(node)?.slice(0, 80) : typeof node}. Turn it into text or into components.`);
  const last = out[out.length - 1];
  if (last && typeof last.node === 'string') last.node += String(node);
  else out.push({ slot: path, node: String(node) });
  return out;
}

const isContext = (type: Inst['type']): type is Provider => typeof type === 'object';
const isDrawn = (type: Inst['type']): type is string => typeof type === 'string';

function mount(parent: Inst, slot: string, node: Element | string): Inst {
  const { view } = parent;
  const type = typeof node === 'string' ? '#' : node.type;
  const inst: Inst = {
    view, parent, slot, type,
    depth: parent.depth + 1,
    props: typeof node === 'string' ? { text: node } : node.props,
    kids: [], id: -1, told: [], hooks: null, fresh: [], dirty: false, gone: false,
  };
  if (inst.depth > 200) throw new RangeError('These components are inside each other 200 times. Does one of them draw itself?');
  if (isDrawn(type)) {
    if (++view.size - view.leaves > NODES_MOST) throw new RangeError(`A view may have ${NODES_MOST} nodes, and this one has more. Show less at a time.`);
    inst.id = ++ids;
    view.nodes.set(inst.id, inst);
    view.ops.push(['+', inst.id, type, plain(inst.props)]);
  }
  try {
    draw(inst);
  } catch (e) {
    undo(inst);
    throw e;
  }
  return inst;
}

function unmount(inst: Inst, told: number[] | null): void {
  inst.gone = true;
  if (inst.id > 0) {
    inst.view.size--;
    inst.view.nodes.delete(inst.id);
    told?.push(inst.id);
  }
  for (const hook of inst.hooks ?? []) if (hook.stop) safely(hook.stop);
  // Only the first that the app draws is told: it knows what is inside.
  for (const kid of inst.kids) unmount(kid, inst.id > 0 ? null : told);
}

/** Takes away what was begun and will not be shown, because something beside it threw. */
function undo(inst: Inst): void {
  const gone: number[] = [];
  unmount(inst, gone);
  if (gone.length) inst.view.ops.push(['-', gone]);
}

/** What an instance draws, from its props and, for a component, from its hooks. */
function draw(inst: Inst): void {
  inst.dirty = false;
  const { type, props } = inst;
  let node: Node;
  if (typeof type === 'function') {
    const [was, wasAt] = [current, at];
    current = inst;
    at = 0;
    inst.fresh = [];
    const before = inst.hooks?.length;
    inst.hooks ??= [];
    try {
      node = type(props);
      if (before !== undefined && at !== before) throw new Error(`${type.name || 'A component'} used ${at} hooks, and ${before} the time before. Hooks cannot be inside an "if" or a loop.`);
    } finally {
      current = was;
      at = wasAt;
    }
  } else node = props.children as Node;
  if (type !== '#') place(inst, node);
  if (inst.fresh.length) {
    effects.push(...inst.fresh);
    inst.fresh = [];
  }
}

/** Said once for each place, or a list would fill the console. */
const told = new Set<string>();
function once(inst: Inst, key: string, words: string): void {
  let by: Inst | null = inst;
  while (by && typeof by.type !== 'function') by = by.parent;
  const name = (by && typeof by.type === 'function' && by.type.name) || '';
  const mark = `${name} ${key}`;
  if (told.has(mark) || told.size > 200) return;
  told.add(mark);
  log('warn', name ? `In <${name}>: ${words}` : words);
}
/** Only the first ones: a key or a text may be anything. */
const short = (words: string): string => (words.length > 40 ? `${words.slice(0, 40)}…` : words);
/** Whether words that are put here are seen: the nearest thing that the app draws has to be a text. */
function holdsWords(inst: Inst): boolean {
  let over: Inst | null = inst;
  while (over && over.id < 0) over = over.parent;
  return over?.type === 'Text';
}

/** How many things of the app are in it. */
const sizeOf = (inst: Inst): number => inst.kids.reduce((n, kid) => n + sizeOf(kid), inst.id > 0 ? 1 : 0);

/** Makes the children of an instance be these. */
function place(inst: Inst, node: Node): void {
  const next = flat(node, '', []);
  const old = new Map(inst.kids.map((k) => [k.slot, k]));
  const gone: number[] = [];
  const kids: Inst[] = [];
  const born: Inst[] = [];
  const taken = new Set<string>();
  // Those that go are still here while the ones that come are made, and do not take their room.
  const stay = new Set(next.map((it) => it.slot));
  let leaves = 0;
  for (const kid of inst.kids) if (!stay.has(kid.slot)) leaves += sizeOf(kid);
  inst.view.leaves += leaves;
  try {
    for (const { slot: wanted, node: it } of next) {
      let slot = wanted;
      if (taken.has(slot)) {
        once(inst, slot, `two children have the same key, "${short(slot.slice(slot.lastIndexOf('.=') + 2))}". Give each one a key of its own, or what is kept in one goes to the other.`);
        for (let n = 2; taken.has(slot); n++) slot = `${wanted} ${n}`;
      }
      taken.add(slot);
      const was = old.get(slot);
      const type = typeof it === 'string' ? '#' : it.type;
      if (type === '#' && (it as string).trim() && !holdsWords(inst)) once(inst, 'words', `"${short((it as string).trim())}" is not seen. Words go inside <Text>.`);
      if (was && was.type === type) {
        old.delete(slot);
        patch(was, typeof it === 'string' ? { text: it } : it.props);
        kids.push(was);
      } else {
        const kid = mount(inst, slot, it);
        born.push(kid);
        kids.push(kid);
      }
    }
  } catch (e) {
    for (const kid of born) undo(kid);
    throw e;
  } finally {
    inst.view.leaves -= leaves;
  }
  for (const it of old.values()) unmount(it, gone);
  inst.kids = kids;
  if (gone.length) inst.view.ops.push(['-', gone]);
  if (inst.id >= 0) order(inst);
}

function patch(inst: Inst, props: Props): void {
  const was = inst.props;
  inst.props = props;
  const { type } = inst;
  if (isDrawn(type)) {
    const [a, b] = [plain(was), plain(props)];
    const changed: Props = {};
    for (const k of Object.keys(b)) if (!deepSame(a[k], b[k])) changed[k] = b[k];
    for (const k of Object.keys(a)) if (!(k in b)) changed[k] = null;
    // One that stands still is drawn once more when what draws it is another: it has something new to show.
    if (type === 'Canvas' && props.paused === true && was.onFrame !== props.onFrame) changed.turn = ++turns;
    if (Object.keys(changed).length) inst.view.ops.push(['=', inst.id, changed]);
    if (type === '#' || was.children === props.children) return;
  } else if (typeof type === 'function') {
    const still = (type as { still?: (a: Props, b: Props) => boolean }).still;
    if (still && !inst.dirty && still(was, props)) return;
  } else if (isContext(type) && !Object.is(was.value, props.value)) inst.readers?.forEach(mark);
  draw(inst);
}

function collect(inst: Inst, out: number[]): number[] {
  for (const kid of inst.kids) {
    if (kid.id > 0) out.push(kid.id);
    else collect(kid, out);
  }
  return out;
}

/** Tells the app the children of something it draws, if they are others or in another order. */
function order(inst: Inst): void {
  const now = collect(inst, []);
  if (sameList(now, inst.told)) return;
  inst.told = now;
  inst.view.ops.push(['>', inst.id, now]);
}

function mark(inst: Inst): void {
  if (inst.dirty || inst.gone) return;
  inst.dirty = true;
  dirty.push(inst);
}

function broke(view: View, inst: Inst, e: unknown): void {
  const name = typeof inst.type === 'function' ? inst.type.name : '';
  log('error', name ? `<${name}> could not be drawn.` : 'This could not be drawn.', e);
  say({ t: 'broken', view: view.id, message: e instanceof Error ? e.message : String(e) });
}

/** Draws whatever changed, and then lets the effects run, until nothing changes any more. */
export function flush(): void {
  for (let round = 0; dirty.length || effects.length; round++) {
    if (round > ROUNDS_MOST) {
      log('error', 'A component changes its state every time it is drawn, so it would never be done. Change it in an event, or in an effect with the right dependencies.');
      for (const it of dirty) it.dirty = false;
      dirty = [];
      effects = [];
      break;
    }
    const now = dirty.sort((a, b) => a.depth - b.depth);
    dirty = [];
    for (const inst of now) {
      if (inst.gone || !inst.dirty) continue;
      try {
        draw(inst);
        // What it draws belongs to the first thing over it that the app has.
        let over = inst.parent;
        while (over && over.id < 0) over = over.parent;
        if (over && inst.id < 0) order(over);
      } catch (e) {
        broke(inst.view, inst, e);
      }
    }
    // Everything that was is cleaned before anything new begins, so that two that share something do not undo each other.
    const todo = effects.filter((it) => !it.inst.gone);
    effects = [];
    for (const { hook } of todo) {
      if (hook.stop) safely(hook.stop);
      hook.stop = undefined;
    }
    for (const { inst, hook, run } of todo) {
      if (inst.gone) continue;
      const stop = safely(run);
      hook.stop = typeof stop === 'function' ? stop : undefined;
    }
  }
  for (const view of views.values()) {
    if (!view.ops.length) continue;
    say({ t: 'draw', view: view.id, ops: view.ops });
    view.ops = [];
  }
}
atTheEnd(flush);

export function openView(id: number, node: Node): void {
  closeView(id);
  const view = { id, ops: [], nodes: new Map(), size: 0, leaves: 0 } as unknown as View;
  view.root = { view, parent: null, depth: 0, slot: '', type: Fragment, props: { children: node }, kids: [], id: 0, told: [], hooks: null, fresh: [], dirty: false, gone: false };
  views.set(id, view);
  try {
    draw(view.root);
  } catch (e) {
    view.ops = [];
    broke(view, view.root, e);
  }
}

export function closeView(id: number): void {
  const view = views.get(id);
  if (!view) return;
  views.delete(id);
  unmount(view.root, null);
}

/** Something happened to a node: `on` is the name of the prop. */
export function touched(view: number, node: number, on: string, value: unknown): void {
  const f = views.get(view)?.nodes.get(node)?.props[on];
  if (typeof f === 'function') safely(() => f(value));
}

/** The function that a node was given under a name, for what does not go through `touched`. */
export function handlerOf(node: number, on: string): ((...a: never[]) => unknown) | null {
  for (const view of views.values()) {
    const f = view.nodes.get(node)?.props[on];
    if (typeof f === 'function') return f as (...a: never[]) => unknown;
  }
  return null;
}

/** Draws every view again: the theme or the language changed, which any of them may have used. */
export function drawAll(): void {
  const all = (inst: Inst): void => {
    if (typeof inst.type === 'function') mark(inst);
    inst.kids.forEach(all);
  };
  for (const view of views.values()) all(view.root);
}

/** The name of the component that is being drawn now, if one is. */
export const drawing = (): string | null => (current ? (typeof current.type === 'function' && current.type.name) || 'a component' : null);

// The hooks.

function hook(): Hook {
  if (!current) throw new Error('A hook like useState only works inside a component, while it is being drawn.');
  const all = current.hooks!;
  if (at === all.length) all.push({});
  return all[at++];
}

export type Setter<T> = (next: T | ((was: T) => T)) => void;

export function useState<T>(initial: T | (() => T)): [T, Setter<T>];
export function useState<T = undefined>(): [T | undefined, Setter<T | undefined>];
export function useState(initial?: unknown): [unknown, Setter<unknown>] {
  const inst = current!;
  const h = hook();
  if (!h.set) {
    h.value = typeof initial === 'function' ? initial() : initial;
    h.set = (next) => {
      const v = typeof next === 'function' ? next(h.value) : next;
      if (Object.is(v, h.value)) return;
      h.value = v;
      mark(inst);
    };
  }
  return [h.value, h.set];
}

export function useReducer<S, A>(reduce: (state: S, action: A) => S, initial: S): [S, (action: A) => void] {
  const [state, set] = useState(initial);
  const last = useRef(reduce);
  last.current = reduce;
  const send = useCallback((action: A) => set((s) => last.current(s, action)), []);
  return [state, send];
}

export function useRef<T>(initial: T): { current: T };
export function useRef<T = undefined>(): { current: T | undefined };
export function useRef(initial?: unknown): { current: unknown } {
  const h = hook();
  return (h.value ??= { current: initial }) as { current: unknown };
}

export function useMemo<T>(make: () => T, deps: readonly unknown[]): T {
  const h = hook();
  if (!sameList(h.deps, deps)) {
    h.value = make();
    h.deps = deps;
  }
  return h.value as T;
}

export const useCallback = <F extends (...args: never[]) => unknown>(f: F, deps: readonly unknown[]): F => useMemo(() => f, deps);

/** Runs after everything was drawn, that of what is inside first. What it returns runs before the next time, and at the end. */
export function useEffect(run: () => void | (() => void), deps?: readonly unknown[]): void {
  const inst = current!;
  const h = hook();
  if (deps && sameList(h.deps, deps)) return;
  h.deps = deps;
  inst.fresh.push({ inst, hook: h, run });
}

export function createContext<T>(initial: T): Context<T> {
  const context = { initial } as Context<T>;
  context.Provider = { of: context } as unknown as Context<T>['Provider'];
  return context;
}

export function useContext<T>(context: Context<T>): T {
  hook();
  for (let it = current!.parent; it; it = it.parent)
    if (isContext(it.type) && it.type.of === (context as Context<unknown>)) {
      (it.readers ??= new Set()).add(current!);
      return it.props.value as T;
    }
  return context.initial;
}

/** Follows something that changes outside of the components. */
export function useOutside<T>(listen: (changed: () => void) => () => void, read: () => T): T {
  const [, again] = useState(0);
  const now = read();
  // The way of reading it is another in each drawing: it may look for something else by now.
  const last = useRef({ now, read });
  last.current = { now, read };
  useEffect(() => {
    const look = () => {
      if (!Object.is(last.current.read(), last.current.now)) again((n) => n + 1);
    };
    const stop = listen(look);
    look();
    return stop;
  }, [listen]);
  return now;
}

/** The same component, not drawn again while its props are the same. */
export function memo<P>(component: Component<P>, still: (was: P, now: P) => boolean = same as never): Component<P> {
  const it = (props: P) => component(props);
  Object.defineProperty(it, 'name', { value: component.name });
  return Object.assign(it, { still });
}
