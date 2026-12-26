/**
 * What a mod draws, as the app knows it: a tree of a closed list of things, each
 * with a closed list of props. The runtime of the mod sends small changes
 * (sdk/mod/src/runtime/tree.ts), and whatever is not on the lists is not there.
 *
 * A mod can change the runtime that it runs with, so nothing here counts on the
 * changes making sense. Pure.
 */
export type NodeType =
  | 'View' | 'Row' | 'Card' | 'ScrollView' | 'List' | 'Animated' | 'Text' | '#'
  | 'Button' | 'Input' | 'Switch' | 'Slider' | 'Choice' | 'Image' | 'Icon' | 'Avatar' | 'Name'
  | 'Progress' | 'Spinner' | 'Divider' | 'Spacer' | 'Canvas';
export type Props = Readonly<Record<string, unknown>>;
export type ModNode = { readonly id: number; readonly type: NodeType; readonly props: Props; readonly kids: readonly number[] };

type Read = (v: unknown) => unknown;

export const text =
  (most: number): Read =>
  (v) =>
    typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, most) : undefined;
export const number =
  (least: number, most: number): Read =>
  (v) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.min(most, Math.max(least, v)) : undefined;
const bool: Read = (v) => (typeof v === 'boolean' ? v : undefined);
/** Something of the creator's is there to be called. */
const called: Read = (v) => (v === true ? true : undefined);
const one =
  (...of: string[]): Read =>
  (v) =>
    typeof v === 'string' && of.includes(v) ? v : undefined;

export const THEME_COLORS = [
  'primary', 'onPrimary', 'text', 'textSecondary', 'textMuted', 'background', 'surface', 'surfaceMuted', 'surfaceElevated', 'border', 'divider',
  'success', 'warning', 'danger', 'info',
] as const;
const COLOR = new RegExp(`^(?:(?:${THEME_COLORS.join('|')})(?:/(?:100|[1-9]?\\d))?|#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?|#[0-9a-fA-F]{3})$`);
const color: Read = (v) => (typeof v === 'string' && COLOR.test(v) ? v : undefined);
/** Points, or a share of what is around. */
const size =
  (least: number, most: number): Read =>
  (v) =>
    typeof v === 'string' ? (/^-?\d{1,3}(\.\d+)?%$/.test(v) && Math.abs(parseFloat(v)) <= 100 ? v : undefined) : number(least, most)(v);

const record =
  (shape: Record<string, Read>): Read =>
  (v) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return undefined;
    const out: Record<string, unknown> = {};
    for (const [k, read] of Object.entries(shape)) {
      const it = Object.prototype.hasOwnProperty.call(v, k) ? read((v as Record<string, unknown>)[k]) : undefined;
      if (it !== undefined) out[k] = it;
    }
    return out;
  };
const list =
  (of: Read, most: number): Read =>
  (v) =>
    Array.isArray(v) ? v.slice(0, most).map(of).filter((x) => x !== undefined) : undefined;

const ROOM = number(-64, 160);
const INSIDE = number(0, 160);
const LENGTH = size(0, 4000);
const SIDE = size(-400, 2000);
const style = record({
  flex: number(0, 10), direction: one('row', 'column'), wrap: bool, gap: INSIDE,
  align: one('start', 'center', 'end', 'stretch', 'baseline'), justify: one('start', 'center', 'end', 'between', 'around', 'evenly'), alignSelf: one('start', 'center', 'end', 'stretch'),
  padding: INSIDE, paddingX: INSIDE, paddingY: INSIDE, paddingTop: INSIDE, paddingBottom: INSIDE, paddingLeft: INSIDE, paddingRight: INSIDE,
  margin: ROOM, marginX: ROOM, marginY: ROOM, marginTop: ROOM, marginBottom: ROOM, marginLeft: ROOM, marginRight: ROOM,
  width: LENGTH, height: LENGTH, minWidth: LENGTH, minHeight: LENGTH, maxWidth: LENGTH, maxHeight: LENGTH, aspectRatio: number(0.05, 20),
  position: one('absolute'), top: SIDE, bottom: SIDE, left: SIDE, right: SIDE,
  background: color, radius: number(0, 999), border: number(0, 12), borderColor: color, opacity: number(0, 1), clip: bool,
  x: number(-2000, 2000), y: number(-2000, 2000), scale: number(0, 10), rotate: number(-3600, 3600),
});
const moves = record({ x: number(-2000, 2000), y: number(-2000, 2000), scale: number(0, 10), rotate: number(-3600, 3600), opacity: number(0, 1) });

const LABEL = text(200);
const ICON: Read = (v) => (typeof v === 'string' && /^[a-z]{2,20}(-[a-z]{1,12}){0,3}$/.test(v) ? v : undefined);
/** A file of the package, or something the person gave: never an address. */
const SRC: Read = (v) => (typeof v === 'string' && /^(?:kept:[a-z0-9]{1,24}|(?!.*\.\.)[A-Za-z0-9_][A-Za-z0-9._/-]{0,199})$/.test(v) ? v : undefined);

const box = { style, onPress: called, onLongPress: called, label: LABEL };
const KNOWN: Record<NodeType, { props: Record<string, Read>; holds: 'all' | 'words' | 'nothing' }> = {
  View: { props: box, holds: 'all' },
  Row: { props: box, holds: 'all' },
  Card: { props: box, holds: 'all' },
  ScrollView: { props: { style, horizontal: bool }, holds: 'all' },
  List: { props: { style, gap: INSIDE, onRefresh: called }, holds: 'all' },
  Animated: {
    props: { style, from: moves, to: moves, how: (v) => one('spring', 'bounce')(v) ?? number(0, 20_000)(v), delay: number(0, 20_000), loop: bool, onEnd: called },
    holds: 'all',
  },
  Text: {
    props: {
      style, kind: one('title', 'heading', 'body', 'label', 'caption'), weight: one('regular', 'medium', 'bold'), size: number(8, 120), color,
      align: one('left', 'center', 'right'), italic: bool, underline: bool, strike: bool, lines: number(1, 100),
    },
    holds: 'words',
  },
  '#': { props: { text: text(10_000) }, holds: 'nothing' },
  Button: { props: { label: text(80), onPress: called, kind: one('main', 'plain', 'quiet', 'danger'), icon: ICON, disabled: bool, busy: bool, style }, holds: 'nothing' },
  Input: {
    props: {
      value: text(4000), start: text(4000), onChange: called, onSubmit: called, placeholder: text(120), label: text(80), kind: one('text', 'number', 'decimal', 'phone', 'email'),
      lines: number(1, 12), max: number(1, 4000), autoFocus: bool, disabled: bool, error: LABEL, style,
    },
    holds: 'nothing',
  },
  Switch: { props: { value: bool, onChange: called, label: LABEL, hint: LABEL, disabled: bool }, holds: 'nothing' },
  Slider: { props: { value: number(-1e6, 1e6), min: number(-1e6, 1e6), max: number(-1e6, 1e6), step: number(0, 1e6), onChange: called, onEnd: called, label: LABEL, disabled: bool, style }, holds: 'nothing' },
  Choice: { props: { options: list(record({ value: text(80), label: text(60), icon: ICON }), 8), value: text(80), onChange: called, label: LABEL, style }, holds: 'nothing' },
  Image: { props: { src: SRC, fit: one('cover', 'contain', 'fill'), label: LABEL, onPress: called, style }, holds: 'nothing' },
  Icon: { props: { name: ICON, size: number(8, 200), color, label: LABEL }, holds: 'nothing' },
  Avatar: { props: { of: record({ id: text(64), name: text(80) }), size: number(16, 160) }, holds: 'nothing' },
  Name: { props: { of: record({ id: text(64), name: text(80) }) }, holds: 'nothing' },
  Progress: { props: { value: number(0, 1), color, label: LABEL, style }, holds: 'nothing' },
  Spinner: { props: { size: one('small', 'large') }, holds: 'nothing' },
  Divider: { props: {}, holds: 'nothing' },
  Spacer: { props: { size: number(0, 400) }, holds: 'nothing' },
  // `turn` is of the runtime: it goes up when one that stands still has something new to show.
  Canvas: { props: { onFrame: called, onTouch: called, paused: bool, turn: number(0, 2 ** 31), label: LABEL, style }, holds: 'nothing' },
};

/** Twice what the runtime lets a view have: past this it is not the runtime that speaks. */
const NODES_MOST = 4000;
const NONE: readonly number[] = [];

export type Tree = {
  /** The changes of a turn. Whatever does not make sense is passed over. */
  apply: (ops: unknown) => void;
  get: (id: number) => ModNode | undefined;
  /** What the view itself holds. */
  roots: () => readonly number[];
  /** Tells when a node changes; 0 is the view itself. */
  listen: (id: number, changed: () => void) => () => void;
  size: () => number;
};

export function makeTree(): Tree {
  const nodes = new Map<number, ModNode>();
  const ears = new Map<number, Set<() => void>>();
  let roots: readonly number[] = NONE;
  /** What each one is in: 0 for the view itself. */
  const inside = new Map<number, number>();

  const isId = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v > 0;
  const drop = (id: number, changed: Set<number>, deep = 0): void => {
    const node = nodes.get(id);
    if (!node || deep > 200) return;
    nodes.delete(id);
    inside.delete(id);
    changed.add(id);
    for (const kid of node.kids) drop(kid, changed, deep + 1);
  };
  const one = (op: unknown, changed: Set<number>): void => {
    if (!Array.isArray(op)) return;
    const [what, id, a, b] = op as unknown[];
    if (what === '+') {
      if (!isId(id) || nodes.has(id) || nodes.size >= NODES_MOST || typeof a !== 'string' || !Object.prototype.hasOwnProperty.call(KNOWN, a)) return;
      const type = a as NodeType;
      nodes.set(id, { id, type, props: record(KNOWN[type].props)(b) as Props | undefined ?? {}, kids: NONE });
      changed.add(id);
    } else if (what === '=') {
      const node = isId(id) ? nodes.get(id) : undefined;
      if (!node || typeof a !== 'object' || a === null) return;
      const next: Record<string, unknown> = { ...node.props };
      const allowed = KNOWN[node.type].props;
      for (const [k, v] of Object.entries(a)) {
        if (!Object.prototype.hasOwnProperty.call(allowed, k)) continue;
        const it = v === null ? undefined : allowed[k](v);
        if (it === undefined) delete next[k];
        else next[k] = it;
      }
      nodes.set(node.id, { ...node, props: next });
      changed.add(node.id);
    } else if (what === '>') {
      if (!Array.isArray(a)) return;
      const over = id === 0 ? null : isId(id) ? nodes.get(id) : undefined;
      if (over === undefined) return;
      const holds = over ? KNOWN[over.type].holds : 'all';
      const at = over ? over.id : 0;
      const kids = [...new Set(a.filter((k): k is number => isId(k) && nodes.has(k) && k !== id))].filter((k) => {
        // Inside one thing only: a node with two parents would be drawn twice, and those inside it four times, and so on.
        if ((inside.get(k) ?? at) !== at) return false;
        const { type } = nodes.get(k)!;
        // Words only go in a text, and a text holds nothing else.
        return holds === 'all' ? type !== '#' : holds === 'words' && (type === '#' || type === 'Text' || type === 'Name');
      });
      for (const k of over ? over.kids : roots) inside.delete(k);
      for (const k of kids) inside.set(k, at);
      if (over) nodes.set(over.id, { ...over, kids });
      else roots = kids;
      changed.add(over ? over.id : 0);
    } else if (what === '-' && Array.isArray(id)) {
      for (const gone of id) if (isId(gone)) drop(gone, changed);
    }
  };
  return {
    apply(ops) {
      if (!Array.isArray(ops)) return;
      const changed = new Set<number>();
      for (const op of ops) one(op, changed);
      for (const id of changed) ears.get(id)?.forEach((f) => f());
    },
    get: (id) => nodes.get(id),
    roots: () => roots,
    listen(id, f) {
      let set = ears.get(id);
      if (!set) ears.set(id, (set = new Set()));
      set.add(f);
      return () => {
        set.delete(f);
        if (!set.size && ears.get(id) === set) ears.delete(id);
      };
    },
    size: () => nodes.size,
  };
}

/** Deeper than this, nothing more is drawn. */
export const DEPTH_MOST = 24;

/** Each colour as the app paints it: a name of the theme, with how much of it, or what it says. */
export function paint(value: unknown, theme: Readonly<Record<string, string>>, fade: (color: string, by: number) => string): string | undefined {
  if (typeof value !== 'string') return undefined;
  if (value.startsWith('#')) return value;
  const [name, share] = value.split('/');
  const it = theme[name];
  return it && share !== undefined ? fade(it, Number(share) / 100) : it;
}

/** The words of a node, for whoever has no screen. `names` knows people by their id. */
export function wordsOf(tree: Tree, id: number, names?: (id: string) => string | undefined, deep = 0): string {
  const node = tree.get(id);
  if (!node || deep > DEPTH_MOST) return '';
  if (node.type === '#') return String(node.props.text ?? '');
  if (node.type === 'Name') {
    const of = node.props.of as { id?: string; name?: string } | undefined;
    return (of?.id && names?.(of.id)) || of?.name || '';
  }
  const own = typeof node.props.label === 'string' ? node.props.label : '';
  const inside = node.kids.map((k) => wordsOf(tree, k, names, deep + 1)).filter(Boolean);
  return [own, inside.join(node.type === 'Text' ? '' : ', ')].filter(Boolean).join(', ');
}
