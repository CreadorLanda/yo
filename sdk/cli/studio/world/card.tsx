import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { COLORS, type Does, type Thing } from '../../../world/src/format.ts';
import { KIT, linear } from '../../../world/src/seen/color.ts';
import type { Option, V3 } from '../../../world/src/piece.ts';
import { startOf } from '../../src/world/doc.ts';
import { sizeOf } from '../../src/world/space.ts';
import { group, heldOf, lock, nameOf, putHeld, rename, setColor, setDoes, setWith, takesColor, type Doing } from '../../src/world/things.ts';
import { opens } from '../../src/world/wrong.ts';
import { Icon } from '../icon.tsx';
import { Menu, type Item } from '../menu.tsx';
import { phones } from '../phones/all.ts';
import { lookOf } from '../phones/themes.ts';
import { use } from '../store.ts';
import { Num } from './num.tsx';
import { pictureOf, pictures } from './pictures.ts';
import { ORDER, SAYS, type Part } from './says.ts';
import { copyChosen, removeChosen } from './does.ts';
import { lang, now, pieceOf, say, work } from './work.ts';
import { useWorldWords } from './words.ts';

/**
 * What is chosen, beside it: what it is, its colour, and what it does, said in sentences whose numbers are dragged. With
 * several things chosen, what is changed is changed in all of them.
 */
export function Card() {
  const w = useWorldWords();
  const version = use(work, (s) => s.version);
  const quiet = use(work, (s) => s.playing || !!s.armed || s.mode === 'ground');
  const { doc } = now();
  const all = doc.chosenThings;
  const starts = [...doc.chosen].filter((id) => startOf(id) >= 0);
  const key = [...doc.chosen].join();
  void version;
  if (quiet || (!all.length && !starts.length)) return null;
  if (!all.length)
    return (
      <Frame key={key}>
        <header>
          <span className="w-face">
            <Icon name="person" size={20} />
          </span>
          <h2>{w.startAt}</h2>
          <button type="button" className="tool only" aria-label={w.remove} data-tip={w.remove} data-keys="Del" onClick={removeChosen}>
            <Icon name="trash" />
          </button>
        </header>
        <p className="w-small">{w.startAtMore}</p>
        {starts.length === 1 ? <Exact id={starts[0]} at={doc.starts[startOf(starts[0])].at} turn={doc.starts[startOf(starts[0])].turn} /> : null}
      </Frame>
    );
  return (
    <Frame key={key}>
      <Inside all={all} />
    </Frame>
  );
}

/** Stands beside the thing, wherever that is on the screen, and never over it. */
function Frame({ children }: { children: React.ReactNode }) {
  const at = useRef<HTMLDivElement>(null);
  const held = use(work, (s) => s.held);
  useLayoutEffect(() => {
    let asked = 0;
    let [x, y] = [NaN, NaN];
    let side: 1 | -1 = 1;
    const go = () => {
      asked = requestAnimationFrame(go);
      const it = at.current;
      const room = it?.offsetParent as HTMLElement | null;
      if (!it || !room) return;
      const { doc, view } = now();
      const round = view.round(doc.chosen);
      if (!round) return;
      const { middle, r } = round;
      const c = view.spot(middle.x, middle.y, middle.z);
      const wide = Math.min(260, (r / Math.max(0.5, c.far)) * (room.clientHeight / (2 * Math.tan((view.eye.camera.fov * Math.PI) / 360))));
      const [w, h] = [it.offsetWidth, it.offsetHeight];
      const left = room.querySelector<HTMLElement>('.w-drawer')?.getBoundingClientRect().right ?? 0;
      const low = left - room.getBoundingClientRect().left + 14;
      const gap = Math.max(100, wide * 0.8) + 14;
      const fits = (s: 1 | -1) => (s === 1 ? c.x + gap + w < room.clientWidth - 12 : c.x - gap - w > low);
      if (!fits(side) && fits(side === 1 ? -1 : 1)) side = side === 1 ? -1 : 1;
      const tx = Math.min(room.clientWidth - w - 12, Math.max(low, side === 1 ? c.x + gap : c.x - gap - w));
      const ty = Math.min(room.clientHeight - h - 76, Math.max(12, c.y - h * 0.42));
      // It comes along softly, and is there from the beginning when it opens.
      const k = Number.isNaN(x) ? 1 : 0.22;
      [x, y] = Number.isNaN(x) ? [tx, ty] : [x + (tx - x) * k, y + (ty - y) * k];
      it.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
      it.style.setProperty('--from', side === 1 ? '0%' : '100%');
    };
    go();
    return () => cancelAnimationFrame(asked);
  }, []);
  return (
    <div ref={at} className={held ? 'w-card away' : 'w-card'}>
      <div className="w-inner">{children}</div>
    </div>
  );
}

function Inside({ all }: { all: readonly Thing[] }) {
  const w = useWorldWords();
  use(pictures, (p) => p.n);
  const { doc, shapes } = now();
  const [first] = all;
  const piece = pieceOf(first);
  const same = all.every((t) => t.piece === first.piece);
  const ids = all.map((t) => t.id);
  const together = all.length > 1 && !!first.group && all.every((t) => t.group === first.group);
  const locked = all.every((t) => t.locked);
  const face = same && piece ? pictureOf(piece) : null;
  // Of many, what every one of them does.
  const does = Object.fromEntries(Object.entries(shapes.does(first)).filter(([d]) => all.every((t) => shapes.does(t)[d as keyof Does]))) as Does;
  const can = all.filter((t) => {
    const p = pieceOf(t);
    const made = p && shapes.of(t);
    return p && made && takesColor(p, made);
  });
  return (
    <>
      <header>
        <span className="w-face">{face ? <i style={face} /> : <Icon name="cube" size={20} />}</span>
        <h2>
          {same ? (piece ? say(piece.name) : first.piece) : w.chosen(all.length)}
          {same && all.length > 1 ? <small>{w.chosen(all.length)}</small> : null}
        </h2>
        {all.length > 1 ? (
          <button type="button" className={together ? 'tool only on' : 'tool only'} aria-label={together ? w.apart : w.group} data-tip={together ? w.apart : w.group} data-keys="G" aria-pressed={together} onClick={() => group(doc, ids)}>
            <Icon name="link" />
          </button>
        ) : null}
        <button type="button" className="tool only" aria-label={locked ? w.unlock : w.lock} data-tip={locked ? w.unlock : w.lock} data-keys="L" aria-pressed={locked} onClick={() => lock(doc, ids)}>
          <Icon name={locked ? 'lock' : 'unlock'} />
        </button>
        <button type="button" className="tool only" aria-label={w.copy} data-tip={w.copy} data-keys="Ctrl+D" onClick={copyChosen}>
          <Icon name="copy" />
        </button>
        <button type="button" className="tool only" aria-label={w.remove} data-tip={w.remove} data-keys="Del" onClick={removeChosen}>
          <Icon name="trash" />
        </button>
      </header>
      {can.length ? <Colours things={can} /> : null}
      {same && piece?.options ? Object.entries(piece.options).map(([k, o]) => <Opt key={k} name={k} option={o} all={all} />) : null}
      {ORDER.filter((d) => does[d]).map((d) => (
        <Sentence key={d} doing={d} is={does[d] as Record<string, unknown>} ids={ids} first={first} />
      ))}
      <More all={all} does={does} />
      {all.length === 1 ? <Name t={first} /> : null}
      <Tags all={all} />
      {all.length === 1 ? <Exact id={first.id} at={first.at} turn={first.turn ?? 0} size={sizeOf(first)} /> : null}
    </>
  );
}

/** A colour of the kit as the screen has it. The two of the theme are those of the first phone. */
export function cssOf(name: string): string {
  if (name.startsWith('#')) return name;
  if (name === 'main' || name === 'pop') {
    const set = phones.get().list[0]?.set.get();
    return name === 'main' ? lookOf(set?.theme ?? 'official-default', set?.dark ?? false).colors.primary : `rgb(${now().view.colour('pop').join()})`;
  }
  const [r, g, b] = linear(KIT[name as keyof typeof KIT]).map((v) => Math.round(255 * (v < 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)));
  return `rgb(${r},${g},${b})`;
}
function Colours({ things }: { things: readonly Thing[] }) {
  const w = useWorldWords();
  const { doc, view, shapes } = now();
  const ids = things.map((t) => t.id);
  const is = things.every((t) => t.color === things[0].color) ? (things[0].color ?? pieceOf(things[0])?.color) : undefined;
  // It is seen on the thing before it is chosen.
  const tries = (c: string | null) => view.dye(ids, c);
  useEffect(() => () => view.dye([], null), [view]);
  return (
    <div className="w-colours" role="radiogroup" aria-label={w.color} onPointerLeave={() => tries(null)}>
      {COLORS.map((c) => (
        <button key={c} type="button" role="radio" aria-checked={is === c} aria-label={c} style={{ background: cssOf(c) }} onPointerEnter={() => tries(c)} onFocus={() => tries(c)} onBlur={() => tries(null)} onClick={() => setColor(doc, ids, c, shapes.pieces)} />
      ))}
      <label className={is?.startsWith('#') ? 'w-other on' : 'w-other'} data-tip={w.otherColor}>
        <input
          type="color"
          aria-label={w.otherColor}
          value={is?.startsWith('#') ? is : '#ff7a59'}
          onChange={(e) => {
            const c = e.currentTarget.value.toUpperCase();
            doc.step('color', () => setColor(doc, ids, c, shapes.pieces), `color ${ids.join()}`);
          }}
        />
      </label>
    </div>
  );
}

/** What a piece can be: a longer bridge, a sign with other words. */
function Opt({ name, option: o, all }: { name: string; option: Option; all: readonly Thing[] }) {
  const { doc, shapes } = now();
  const ids = all.map((t) => t.id);
  const is = all[0].with?.[name] ?? o.start;
  const set = (v: number | string | boolean, joins?: string) => setWith(doc, ids, name, v, shapes.pieces, joins);
  const label = say(o.name);
  if (o.kind === 'yes')
    return (
      <label className="w-check">
        <input type="checkbox" checked={!!is} onChange={(e) => set(e.currentTarget.checked)} />
        {label}
      </label>
    );
  return (
    <p className="w-says plain">
      {label}{' '}
      {o.kind === 'number' ? (
        <Num value={Number(is)} min={o.min} max={o.max} step={o.step ?? 0.5} label={label} onBegin={() => doc.begin('option')} onChange={(v) => set(v)} onEnd={(put) => (put ? doc.end() : doc.cancel())} />
      ) : o.kind === 'one' ? (
        <Pick value={String(is)} of={o.of.map((x) => ({ id: x.id, name: say(x.name) }))} label={label} onPick={(v) => set(v)} />
      ) : (
        <Write value={String(is)} most={o.most} label={label} onWrite={(v) => set(v)} />
      )}
    </p>
  );
}

function Sentence({ doing, is, ids, first }: { doing: Doing; is: Record<string, unknown>; ids: readonly string[]; first: Thing }) {
  const w = useWorldWords();
  const said = SAYS[doing];
  if (!said) return null;
  const { doc, shapes } = now();
  const set = (next: Record<string, unknown>) => setDoes(doc, ids, doing, next as never, shapes.pieces);
  const parts = said[lang()](is);
  return (
    <div className="w-doing">
      <Icon name={said.icon} size={16} />
      <p className="w-says">
        {parts.map((p, i) => (
          <Fragment key={i}>
            {typeof p !== 'string' || !p.startsWith(',') ? ' ' : null}
            <One part={p} doing={doing} is={is} label={say(said.name)} set={set} first={first} />
          </Fragment>
        ))}
      </p>
      <button type="button" className="tool only w-small-tool" aria-label={`${w.takeAway}: ${say(said.name)}`} data-tip={w.takeAway} onClick={() => setDoes(doc, ids, doing, null, shapes.pieces)}>
        <Icon name="close" size={14} />
      </button>
    </div>
  );
}
function One({ part: p, doing, is, label, set, first }: { part: Part; doing: Doing; is: Record<string, unknown>; label: string; set(next: Record<string, unknown>): void; first: Thing }) {
  const { doc } = now();
  if (typeof p === 'string') return p;
  // What a drag changes is read again each time: the sentence that began it is an old one by then.
  const fresh = () => now().shapes.does(doc.thing(first.id) ?? first)[doing] as Record<string, unknown> | undefined;
  if (p.kind === 'number')
    return <Num value={p.get(is)} min={p.min} max={p.max} step={p.step} unit={p.unit} label={label} onBegin={() => doc.begin('does')} onChange={(v) => set(p.set(fresh() ?? is, v))} onEnd={(put) => (put ? doc.end() : doc.cancel())} />;
  if (p.kind === 'one') return <Pick value={p.get(is)} of={p.of.map((o) => ({ id: o.id, name: say(o.name) }))} label={label} onPick={(v) => set(p.set(is, v))} />;
  if (p.kind === 'text') return <Write value={p.get(is)} most={p.most} label={label} hint={say(p.hint)} onWrite={(v) => set(p.set(is, v))} />;
  return <PickThing value={p.get(is)} like={p.like} label={label} first={first} onPick={(v) => set(p.set(is, v))} />;
}

/** One of a few words, inside a sentence. */
export function Pick({ value, of, label, onPick }: { value: string; of: readonly { id: string; name: string }[]; label: string; onPick(id: string): void }) {
  const [from, setFrom] = useState<HTMLElement | null>(null);
  const items: Item[] = of.map((o) => ({ id: o.id, name: o.name, on: o.id === value, run: () => onPick(o.id) }));
  return (
    <>
      <button type="button" className="w-pick" aria-haspopup="menu" aria-expanded={!!from} aria-label={`${label}: ${of.find((o) => o.id === value)?.name ?? value}`} onClick={(e) => setFrom(from ? null : e.currentTarget)}>
        {of.find((o) => o.id === value)?.name ?? value}
      </button>
      {from ? <Menu from={from} items={items} label={label} side="down" onClose={() => setFrom(null)} /> : null}
    </>
  );
}
/** Another thing of the world. It gets a name when it had none, and nobody has to think of one. */
function PickThing({ value, like, label, first, onPick }: { value: string; like: Doing; label: string; first: Thing; onPick(name: string): void }) {
  const [from, setFrom] = useState<HTMLElement | null>(null);
  const { doc, shapes } = now();
  const far = (t: Thing) => Math.hypot(t.at[0] - first.at[0], t.at[2] - first.at[2]);
  const words = (t: Thing) => t.name ?? say(pieceOf(t)?.name ?? { pt: t.piece, en: t.piece }).toLowerCase();
  const items = (): Item[] =>
    doc.things
      .filter((t) => t.id !== first.id && (t.name || shapes.does(t)[like]))
      .sort((a, b) => Number(!!shapes.does(b)[like]) - Number(!!shapes.does(a)[like]) || far(a) - far(b))
      .slice(0, 12)
      .map((t) => ({
        id: t.id,
        name: words(t),
        more: `${Math.round(far(t))} m`,
        on: !!t.name && t.name === value,
        run: () =>
          doc.step('does', () => {
            if (like === 'opens') return opens(doc, first.id, t.id, shapes.pieces, lang());
            onPick(nameOf(doc, t.id, pieceOf(t)?.name ?? { pt: 'lugar', en: 'place' }, lang()));
          }),
      }));
  const none = lang() === 'pt' ? 'escolher' : 'choose';
  return (
    <>
      <button type="button" className={value ? 'w-pick' : 'w-pick none'} aria-haspopup="menu" aria-expanded={!!from} aria-label={`${label}: ${value || none}`} onClick={(e) => setFrom(from ? null : e.currentTarget)}>
        {value || none}
      </button>
      {from ? <Menu from={from} items={items()} label={label} side="down" onClose={() => setFrom(null)} /> : null}
    </>
  );
}
/** Words inside a sentence, written where they stand. */
function Write({ value, most, label, hint, onWrite }: { value: string; most: number; label: string; hint?: string; onWrite(v: string): void }) {
  const [at, setAt] = useState(value);
  useEffect(() => setAt(value), [value]);
  return (
    <input
      className="w-write"
      aria-label={label}
      placeholder={hint}
      maxLength={most}
      value={at}
      size={Math.min(20, Math.max(4, (at || hint || '').length))}
      onChange={(e) => setAt(e.currentTarget.value)}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') {
          setAt(value);
          requestAnimationFrame(() => (e.target as HTMLElement).blur());
        }
      }}
      onBlur={() => at !== value && onWrite(at.trim())}
    />
  );
}

/** What it does not do yet. */
function More({ all, does }: { all: readonly Thing[]; does: Does }) {
  const w = useWorldWords();
  const [from, setFrom] = useState<HTMLElement | null>(null);
  const { doc, shapes } = now();
  const ids = all.map((t) => t.id);
  const high = pieceOf(all[0])?.size[1] ?? 2;
  const items: Item[] = [
    ...ORDER.filter((d) => !does[d]).map((d): Item => ({ id: d, name: say(SAYS[d]!.name), icon: SAYS[d]!.icon, run: () => setDoes(doc, ids, d, SAYS[d]!.start(high) as never, shapes.pieces) })),
    {
      id: 'falls',
      name: w.falls,
      icon: 'fall',
      line: true,
      on: all.every((t) => t.still === false),
      run: () => {
        const falls = all.every((t) => t.still === false);
        doc.putAll(all.map((t) => ({ ...t, still: falls ? undefined : false })), 'does');
      },
    },
    {
      id: 'ghost',
      name: w.ghost,
      icon: 'eye',
      on: all.every((t) => t.ghost),
      run: () => {
        const ghost = all.every((t) => t.ghost);
        doc.putAll(all.map((t) => ({ ...t, ghost: ghost ? undefined : true })), 'does');
      },
    },
    {
      id: 'guide',
      name: w.guide,
      icon: 'eyeOff',
      on: all.every((t) => t.guide),
      run: () => {
        const guide = all.every((t) => t.guide);
        doc.putAll(all.map((t) => ({ ...t, guide: guide ? undefined : true })), 'does');
      },
    },
  ];
  return (
    <div className="w-more">
      <button type="button" className="tool" aria-haspopup="menu" aria-expanded={!!from} onClick={(e) => setFrom(from ? null : e.currentTarget)}>
        <Icon name="add" size={16} />
        {w.add}
      </button>
      {all.every((t) => t.still === false) ? <span className="w-tag">{w.falls}</span> : null}
      {all.every((t) => t.ghost) ? <span className="w-tag">{w.ghost}</span> : null}
      {all.every((t) => t.guide) ? <span className="w-tag">{w.guide}</span> : null}
      {from ? <Menu from={from} items={items} label={w.add} side="down" wide={264} onClose={() => setFrom(null)} /> : null}
    </div>
  );
}
function Name({ t }: { t: Thing }) {
  const w = useWorldWords();
  return (
    <p className="w-says plain w-name">
      {w.calls} <Write value={t.name ?? ''} most={40} label={w.calls} hint={w.callsMore} onWrite={(v) => rename(now().doc, t.id, v)} />
    </p>
  );
}

/** Words that the code finds things by. With several chosen, those that all of them have, and one more goes to all. */
function Tags({ all }: { all: readonly Thing[] }) {
  const w = useWorldWords();
  const { doc } = now();
  const both = (all[0].tags ?? []).filter((tag) => all.every((t) => t.tags?.includes(tag)));
  const change = (how: (tags: string[]) => string[]) => doc.putAll(all.map((t) => ({ ...t, tags: [...new Set(how([...(t.tags ?? [])]))].slice(0, 8) })), 'name');
  return (
    <p className="w-says plain w-tags">
      {w.tags}{' '}
      {both.map((tag) => (
        <button key={tag} type="button" className="w-pick" aria-label={w.tagOff(tag)} data-tip={w.tagOff(tag)} onClick={() => change((tags) => tags.filter((t) => t !== tag))}>
          {tag}
        </button>
      ))}{' '}
      <Write key={both.join()} value="" most={24} label={w.tags} hint={w.tagsMore} onWrite={(v) => v && change((tags) => [...tags, ...v.split(/[,;]/).map((t) => t.trim()).filter(Boolean)])} />
    </p>
  );
}

/** Where it is and how it is turned, in numbers, for whoever has to have it exactly there. Closed until somebody wants it. */
let exact = false;
function Exact({ id, at, turn, size }: { id: string; at: V3; turn: number; size?: V3 }) {
  const w = useWorldWords();
  const [open, setOpen] = useState(exact);
  const { doc } = now();
  const set = (more: Partial<{ at: V3; turn: number; size: V3 }>, name: 'move' | 'turn' | 'grow') => putHeld(doc, heldOf(doc, [id]).map((h) => ({ ...h, ...more })), name);
  const num = (label: string, value: number, step: number, unit: string, range: [number, number], name: 'move' | 'turn' | 'grow', change: (v: number) => Parameters<typeof set>[0]) => (
    <span>
      {label} <Num value={value} min={range[0]} max={range[1]} step={step} unit={unit} label={label} onBegin={() => doc.begin(name)} onChange={(v) => set(change(v), name)} onEnd={(put) => (put ? doc.end() : doc.cancel())} />
    </span>
  );
  const axis = (k: 0 | 1 | 2, label: string) => num(label, at[k], 0.25, 'm', [-1000, 1000], 'move', (v) => ({ at: at.map((n, i) => (i === k ? v : n)) as V3 }));
  const same = size && size[0] === size[1] && size[1] === size[2];
  return (
    <details className="w-exact" open={open} onToggle={(e) => setOpen((exact = e.currentTarget.open))}>
      <summary>{w.exact}</summary>
      <p className="w-says plain">
        {axis(0, w.measures.x)} {axis(1, w.measures.y)} {axis(2, w.measures.z)} {num(w.measures.turn, turn, 5, '°', [0, 360], 'turn', (v) => ({ turn: v }))}{' '}
        {!size
          ? null
          : same
            ? num(w.measures.size, size[0], 0.1, '×', [0.1, 20], 'grow', (v) => ({ size: [v, v, v] }))
            : ([0, 1, 2] as const).map((k) => <Fragment key={k}>{num(`${w.measures.size} ${'xyz'[k]}`, size[k], 0.1, '×', [0.1, 20], 'grow', (v) => ({ size: size.map((n, i) => (i === k ? v : n)) as V3 }))} </Fragment>)}
      </p>
    </details>
  );
}
