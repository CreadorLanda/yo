import { useEffect, useMemo, useRef, useState } from 'react';
import { ACTIONS, can, isHere, type Action } from './actions.ts';
import { Icon } from './icon.tsx';
import { Keys } from './menu.tsx';
import { change } from './phones/all.ts';
import { DEVICE_IDS } from './phones/devices.ts';
import { NET_IDS } from './phones/net.ts';
import { THEMES } from './phones/themes.ts';
import { use } from './store.ts';
import { ui } from './ui.ts';
import { useWords, type Words } from './words/index.ts';

/** Without accents, so that "sitio" finds "sítio". */
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Every choice of the menus, by its name: "coral" is quicker to write than to find. */
const choices = (w: Words): Action[] => [
  ...(can('theme') ? THEMES : []).map((t): Action => ({
    id: `theme-${t.id}`,
    name: () => `${w.theme}: ${t.name}`,
    icon: 'palette',
    run: () => change({ theme: t.id }),
  })),
  ...DEVICE_IDS.map((d): Action => ({ id: `size-${d}`, name: () => `${w.size}: ${w.devices[d]}`, icon: 'phone', run: () => change({ device: d }) })),
  ...(can('net') ? NET_IDS : []).map((n): Action => ({
    id: `net-${n}`,
    name: () => `${w.net}: ${w.nets[n]}`,
    icon: 'network',
    run: () => change({ net: n }),
  })),
];

export function Palette() {
  const open = use(ui, (u) => u.palette);
  return open ? <Asking /> : null;
}

function Asking() {
  const w = useWords();
  const [asked, setAsked] = useState('');
  const [at, setAt] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const before = useRef(document.activeElement as HTMLElement | null);
  const found = useMemo(() => {
    const actions = ACTIONS.filter((a) => a.id !== 'palette' && isHere(a));
    const all = [...actions, ...choices(w)];
    const words = plain(asked).split(/\s+/).filter(Boolean);
    if (!words.length) return actions.filter((a) => !a.id.startsWith('pick-'));
    // What begins with what was written comes first.
    return all
      .map((a) => ({ a, name: plain(a.name(w)) }))
      .filter(({ name }) => words.every((it) => name.includes(it)))
      .sort((x, y) => Number(y.name.startsWith(words[0])) - Number(x.name.startsWith(words[0])))
      .map(({ a }) => a);
  }, [asked, w]);
  const now = Math.min(at, found.length - 1);
  useEffect(() => {
    list.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' });
  }, [now]);
  const close = () => {
    ui.set({ palette: false });
    before.current?.focus?.();
  };
  const run = (a: Action | undefined) => {
    if (!a) return;
    close();
    a.run();
  };
  return (
    <div className="veil" onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <div
        className="palette"
        role="dialog"
        aria-label={w.palette.ask}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Escape') close();
          else if (e.key === 'Enter') run(found[now]);
          else if (e.key === 'ArrowDown') setAt((now + 1) % found.length);
          else if (e.key === 'ArrowUp') setAt((now - 1 + found.length) % found.length);
          else return;
          e.preventDefault();
        }}
      >
        <input
          autoFocus
          value={asked}
          placeholder={w.palette.ask}
          aria-label={w.palette.ask}
          role="combobox"
          aria-expanded
          aria-controls="found"
          onChange={(e) => {
            setAsked(e.target.value);
            setAt(0);
          }}
        />
        <div ref={list} id="found" role="listbox" className="found">
          {found.length ? (
            found.map((a, i) => (
              <button
                key={a.id}
                type="button"
                role="option"
                aria-selected={i === now}
                className="item"
                tabIndex={-1}
                onPointerMove={() => setAt(i)}
                onClick={() => run(a)}
              >
                <Icon name={a.icon} />
                <span className="words">{a.name(w)}</span>
                {a.keys ? <Keys of={a.keys} /> : null}
              </button>
            ))
          ) : (
            <p className="none">{w.palette.none}</p>
          )}
        </div>
      </div>
    </div>
  );
}
