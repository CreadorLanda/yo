import { useRef, type PointerEvent } from 'react';
import { actionOf, showTab } from '../actions.ts';
import { host } from '../host.ts';
import { lines } from '../lines.ts';
import { stage } from '../stages/index.ts';
import { use } from '../store.ts';
import { PANEL, ui, type Tab } from '../ui.ts';
import { useWords } from '../words/index.ts';

/** What each tab has to say from outside: something went wrong there since. */
function useMarks(): Partial<Record<Tab, 'error' | 'warning'>> {
  const { errors } = use(lines, (l) => l);
  const findings = use(host, (h) => h.findings);
  const check = findings?.some((f) => f.level === 'error') ? 'error' : findings?.some((f) => f.level === 'warning') ? 'warning' : undefined;
  return { console: errors ? 'error' : undefined, check };
}

export function Panel() {
  const w = useWords();
  const { tab: asked, panel: beside, aside, wide, place } = use(ui, (u) => u);
  const worlds = use(host, (h) => h.worlds.length);
  const panel = place === 'world' && worlds ? aside : beside;
  const { tabs } = stage();
  // The one that was open may be of another kind of thing.
  const now = tabs.find((t) => t.id === asked) ?? tabs[0];
  const tab = now.id;
  const marks = useMarks();
  const from = useRef<{ x: number; wide: number } | null>(null);
  const edge = {
    onPointerDown: (e: PointerEvent) => {
      from.current = { x: e.clientX, wide };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: PointerEvent) => {
      if (from.current)
        ui.set({ wide: Math.round(Math.min(PANEL.most, innerWidth - 420, Math.max(PANEL.least, from.current.wide + from.current.x - e.clientX))) });
    },
    onPointerUp: () => (from.current = null),
    onDoubleClick: () => ui.set({ wide: PANEL.usual }),
  };
  const { Inside } = now;
  const turn = (e: React.KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    e.stopPropagation();
    const next = tabs[(tabs.indexOf(now) + by + tabs.length) % tabs.length].id;
    showTab(next);
    (e.currentTarget.querySelector(`[data-tab=${next}]`) as HTMLElement | null)?.focus();
  };
  return (
    <aside className="panel" hidden={!panel}>
      <i className="edge" role="separator" aria-orientation="vertical" {...edge} />
      <nav role="tablist" onKeyDown={turn}>
        {tabs.map(({ id: it, name }, i) => (
          <button
            key={it}
            type="button"
            role="tab"
            id={`tab-${it}`}
            data-tab={it}
            aria-selected={it === tab}
            aria-controls="inside"
            tabIndex={it === tab ? 0 : -1}
            data-keys={actionOf(`tab-${i + 1}`).keys}
            onClick={() => showTab(it)}
          >
            {name(w)}
            {marks[it] && it !== tab ? <i className={`mark ${marks[it]}`} /> : null}
          </button>
        ))}
      </nav>
      <section id="inside" role="tabpanel" aria-labelledby={`tab-${tab}`} className="inside">
        <Inside />
      </section>
    </aside>
  );
}
