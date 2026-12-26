import { useRef, type PointerEvent, type ReactNode } from 'react';
import { actionOf, showTab } from '../actions.ts';
import { host } from '../host.ts';
import { lines } from '../lines.ts';
import { use } from '../store.ts';
import { PANEL, TABS, ui, type Tab } from '../ui.ts';
import { useWords } from '../words/index.ts';
import { Check } from './check.tsx';
import { Console } from './console.tsx';
import { Frames } from './frames.tsx';
import { Kept } from './kept.tsx';
import { Page } from './page.tsx';
import { Room } from './room.tsx';

const INSIDE: Record<Tab, () => ReactNode> = { console: Console, frames: Frames, room: Room, kept: Kept, page: Page, check: Check };

/** What each tab has to say from outside: something went wrong there since. */
function useMarks(): Partial<Record<Tab, 'error' | 'warning'>> {
  const { errors } = use(lines, (l) => l);
  const findings = use(host, (h) => h.findings);
  const check = findings?.some((f) => f.level === 'error') ? 'error' : findings?.some((f) => f.level === 'warning') ? 'warning' : undefined;
  return { console: errors ? 'error' : undefined, check };
}

export function Panel() {
  const w = useWords();
  const { tab, panel, wide } = use(ui, (u) => u);
  const marks = useMarks();
  const from = useRef<{ x: number; wide: number } | null>(null);
  const edge = {
    onPointerDown: (e: PointerEvent) => {
      from.current = { x: e.clientX, wide };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: PointerEvent) => {
      if (from.current) ui.set({ wide: Math.round(Math.min(PANEL.most, innerWidth - 420, Math.max(PANEL.least, from.current.wide + from.current.x - e.clientX))) });
    },
    onPointerUp: () => (from.current = null),
    onDoubleClick: () => ui.set({ wide: PANEL.usual }),
  };
  const Inside = INSIDE[tab];
  const turn = (e: React.KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    e.stopPropagation();
    const next = TABS[(TABS.indexOf(tab) + by + TABS.length) % TABS.length];
    showTab(next);
    (e.currentTarget.querySelector(`[data-tab=${next}]`) as HTMLElement | null)?.focus();
  };
  return (
    <aside className="panel" hidden={!panel}>
      <i className="edge" role="separator" aria-orientation="vertical" {...edge} />
      <nav role="tablist" onKeyDown={turn}>
        {TABS.map((it) => (
          <button key={it} type="button" role="tab" id={`tab-${it}`} data-tab={it} aria-selected={it === tab} aria-controls="inside" tabIndex={it === tab ? 0 : -1} data-keys={actionOf(`tab-${it}`).keys} onClick={() => showTab(it)}>
            {w.tabs[it]}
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
