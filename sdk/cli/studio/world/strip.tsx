import { useEffect, useRef, useState } from 'react';
import { Icon } from '../icon.tsx';
import { ask, host } from '../host.ts';
import { Menu } from '../menu.tsx';
import { use } from '../store.ts';
import { say as toast } from '../ui.ts';
import { flipClock, goTo, seeAll } from './does.ts';
import { now, putRight, say, work } from './work.ts';
import { useWorldWords } from './words.ts';

/** Under the world: back and forth, the clock, what is wrong, how heavy it is, and falling into it. */
export function Strip({ onPlay, onOpen, onNew }: { onPlay(): void; onOpen(file: string): void; onNew(): void }) {
  const w = useWorldWords();
  const { snaps, runs, file, weight } = use(work, (s) => s);
  const worlds = use(host, (h) => h.worlds);
  const inGame = use(host, (h) => h.round?.worlds?.files) ?? [];
  const [from, setFrom] = useState<HTMLElement | null>(null);
  const { doc } = now();
  const [back, there] = [doc.canUndo, doc.canRedo];
  const much = Math.round(weight.much * 100);
  const name = (f: string) => f.split('/').pop()!.replace('.world.json', '');
  return (
    <div className="w-strip" role="toolbar" aria-label={w.world}>
      <button type="button" className="tool" aria-haspopup="menu" aria-expanded={!!from} aria-label={`${w.worlds}: ${name(file ?? '')}`} data-tip={w.worlds} onClick={(e) => setFrom(from ? null : e.currentTarget)}>
        <span className="value always">{name(file ?? '')}</span>
        <Icon name="down" size={14} />
      </button>
      {from ? (
        <Menu
          from={from}
          label={w.worlds}
          items={[
            ...worlds.map((it) => ({ id: it.file, name: name(it.file), more: inGame.includes(it.file) ? w.begin.inGame : undefined, on: it.file === file, run: () => onOpen(it.file) })),
            ...(file && inGame.length && !inGame.includes(file) ? [{ id: 'game', name: w.begin.useIt, icon: 'game' as const, line: true, run: () => void useIt(file, w.begin) }] : []),
            { id: 'new', name: w.begin.title, icon: 'add' as const, line: !(file && inGame.length && !inGame.includes(file)), run: onNew },
          ]}
          onClose={() => setFrom(null)}
        />
      ) : null}
      <i className="w-gap" />
      <button type="button" className="tool only" disabled={!back} aria-label={back ? `${w.undo}: ${w.steps[back]}` : w.undo} data-tip={back ? `${w.undo}: ${w.steps[back]}` : w.undo} data-keys="Ctrl+Z" onClick={() => doc.undo()}>
        <Icon name="undo" />
      </button>
      <button type="button" className="tool only" disabled={!there} aria-label={there ? `${w.redo}: ${w.steps[there]}` : w.redo} data-tip={there ? `${w.redo}: ${w.steps[there]}` : w.redo} data-keys="Ctrl+Shift+Z" onClick={() => doc.redo()}>
        <Icon name="redo" />
      </button>
      <i className="w-gap" />
      <button type="button" className="tool only" aria-pressed={snaps} aria-label={w.snaps} data-tip={w.snapsMore} data-keys="N" onClick={() => work.set({ snaps: !snaps })}>
        <Icon name="magnet" />
      </button>
      <button type="button" className="tool only" aria-pressed={runs} aria-label={runs ? w.still : w.clock} data-tip={runs ? w.still : w.clock} data-keys="T" onClick={flipClock}>
        <Icon name={runs ? 'pause' : 'time'} />
      </button>
      <button type="button" className="tool only" aria-label={w.whole} data-tip={w.whole} data-keys="Home" onClick={seeAll}>
        <Icon name="locate" />
      </button>
      <i className="w-gap" />
      <button type="button" className={much > 100 ? 'w-weight over' : 'w-weight'} aria-label={w.phoneHeavy(much)} data-tip={much > 100 ? w.heavyMore : w.phoneHeavy(much)} onClick={() => much > 60 && now().view.eye.look(now().view.eye.focus.clone().set(...weight.at), 22)}>
        <Icon name="phone" size={15} />
        <span>
          <i style={{ width: `${Math.min(100, much)}%` }} />
        </span>
      </button>
      <Tells />
      <i className="w-gap" />
      <button type="button" className="primary" data-tip={w.playMore} data-keys="P" onClick={onPlay}>
        <Icon name="play" size={15} />
        {w.play}
      </button>
    </div>
  );
}

/** The game opens this world from now on, and not the one before. */
export async function useIt(file: string, words: { used: string; notUsed: string }): Promise<boolean> {
  const { ok } = await ask<{ ok: boolean }>('opensWorld', { file }).catch(() => ({ ok: false }));
  toast(ok ? words.used : words.notUsed);
  return ok;
}

/** What is wrong, in one line, with one touch that puts it right. */
function Tells() {
  const w = useWorldWords();
  const all = use(work, (s) => s.wrongs);
  const refused = use(work, (s) => s.refused);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const { doc } = now();
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setOpen(false);
    };
    addEventListener('pointerdown', out, true);
    addEventListener('keydown', key, true);
    return () => {
      removeEventListener('pointerdown', out, true);
      removeEventListener('keydown', key, true);
    };
  }, [open]);
  if (refused)
    return (
      <span className="w-refused" role="alert" data-tip={refused}>
        <Icon name="warning" size={17} />
        {w.refused}
      </span>
    );
  if (!all.length)
    return (
      <span className="w-well" role="status">
        <Icon name="check" size={16} />
        <span className="value">{w.right}</span>
      </span>
    );
  const many = (n: number) => w.wrongs(n);
  return (
    <div ref={box} className="w-tells">
      <button type="button" className="tool w-count" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="hint" size={17} />
        {many(all.length)}
      </button>
      {open ? (
        <ul>
          {all.slice(0, 40).map((it, i) => (
            <li key={`${it.rule} ${it.ids.join()} ${i}`} className={it.level}>
              <button
                type="button"
                className="w-line"
                aria-label={`${say(it.say)} ${w.see}`}
                onClick={() => {
                  if (!it.ids.length) return;
                  work.set({ mode: 'things' });
                  doc.choose(it.ids);
                  goTo(it.ids);
                  // What it is about is what is looked at now.
                  setOpen(false);
                }}
              >
                {say(it.say)}
                {it.line ? <small>{w.line(it.line)}</small> : null}
              </button>
              {it.fix ? (
                <button type="button" className="tool w-fix" onClick={() => putRight(it)}>
                  {say(it.fix.say)}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
