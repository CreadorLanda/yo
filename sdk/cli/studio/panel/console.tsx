import { memo, useDeferredValue, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Step } from '../../src/types.ts';
import { explain } from '../explain.ts';
import { ask } from '../host.ts';
import { Icon } from '../icon.tsx';
import { clearLines, lines, stepsOf, type Row } from '../lines.ts';
import { phones } from '../phones/all.ts';
import { colourOf, NAMES, REAL } from '../phones/people.ts';
import { use } from '../store.ts';
import { isDark, say, ui } from '../ui.ts';
import { useWords, words } from '../words/index.ts';
import { Code } from './code.tsx';

const own = (s: Step) => !!s.spot && !/(^|\/)(node_modules|packages\/(games|mod)\/dist)\//.test(s.spot.file);
const shortOf = (file: string) => file.split('/').pop()!;

export async function openFile(file: string, line: number, column = 1): Promise<void> {
  const { editor } = await ask<{ editor: string | null }>('edit', { file, line, column }).catch(() => ({ editor: null }));
  const w = words().console;
  if (editor) return say(w.opened(editor));
  await navigator.clipboard?.writeText(`${file}:${line}`).catch(() => {});
  say(w.noEditor);
}

type Level = 'error' | 'warn' | 'log';
const levelOf = (row: Row): Level => (row.level === 'error' || row.level === 'warn' ? row.level : 'log');

export function Console() {
  const w = useWords();
  const { rows, errors, warnings } = use(lines, (l) => l);
  const picked = use(ui, (u) => u.picked);
  const [asked, setAsked] = useState('');
  const [off, setOff] = useState<ReadonlySet<Level>>(new Set());
  const wanted = useDeferredValue(asked.trim().toLowerCase());
  const shown = rows.filter((r) => {
    if (r.level === 'note') return !wanted;
    if (off.has(levelOf(r))) return false;
    // What no phone said, such as an export, is for all of them.
    if (picked && r.from.length && !r.from.includes(picked) && !r.from.includes(REAL)) return false;
    return !wanted || r.text.toLowerCase().includes(wanted);
  });
  const box = useRef<HTMLDivElement>(null);
  const follows = useRef(true);
  useLayoutEffect(() => {
    if (follows.current) box.current!.scrollTop = box.current!.scrollHeight;
  }, [shown.length, rows]);
  const counts: Record<Level, number> = { error: errors, warn: warnings, log: 0 };
  const said = shown.some((r) => r.level !== 'note');
  return (
    <div className="console">
      <div className="tools">
        <label className="field">
          <Icon name="search" size={16} />
          <input
            type="search"
            value={asked}
            placeholder={w.console.search}
            aria-label={w.console.search}
            onChange={(e) => setAsked(e.target.value)}
          />
        </label>
        {(['error', 'warn', 'log'] as const).map((level) => (
          <button
            key={level}
            type="button"
            className={`chip ${level}`}
            aria-pressed={!off.has(level)}
            data-tip={w.console.levels[level]}
            onClick={() => setOff((was) => new Set(was.has(level) ? [...was].filter((l) => l !== level) : [...was, level]))}
          >
            <Icon name={({ error: 'wrong', warn: 'warning', log: 'chat' } as const)[level]} size={16} />
            {counts[level] ? <span>{counts[level] > 999 ? '999+' : counts[level]}</span> : null}
          </button>
        ))}
        <button
          type="button"
          className="tool only"
          aria-label={w.console.clear}
          data-tip={w.console.clear}
          disabled={!rows.length}
          onClick={clearLines}
        >
          <Icon name="trash" size={17} />
        </button>
      </div>
      <div
        ref={box}
        className="rows"
        role="log"
        tabIndex={-1}
        onScroll={(e) => {
          const b = e.currentTarget;
          follows.current = b.scrollHeight - b.scrollTop - b.clientHeight < 24;
        }}
      >
        {said ? (
          shown.map((row) => <Line key={row.n} row={row} />)
        ) : (
          <Empty title={rows.length && wanted ? w.console.none : w.console.empty} more={wanted ? undefined : w.console.emptyMore} />
        )}
      </div>
    </div>
  );
}

export function Empty({ title, more, children }: { title: string; more?: string; children?: React.ReactNode }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      {more ? <p>{more}</p> : null}
      {children}
    </div>
  );
}

const Line = memo(function Line({ row }: { row: Row }) {
  const w = useWords();
  const { lang } = use(ui, (u) => u);
  const dark = use(ui, isDark);
  const many = use(phones, (p) => p.list.length > 1) || row.from.includes(REAL);
  const [steps, setSteps] = useState<Step[]>([]);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let here = true;
    void stepsOf(row).then((s) => here && setSteps(s));
    return () => {
      here = false;
    };
    // The count changes, and where it was written does not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [row.stack, row.folder]);
  if (row.level === 'note') return <div className="note">{w.console.reloaded}</div>;
  const at = steps.find(own) ?? steps[0];
  const told = explain(row, lang);
  const mine = steps.filter(own);
  const canOpen = !!at?.spot?.around || steps.length > 1 || row.text.length > 400;
  return (
    <div className={`row ${levelOf(row)}${open ? ' open' : ''}`}>
      <div className="said" onClick={() => canOpen && getSelection()?.isCollapsed !== false && setOpen(!open)}>
        {many ? (
          <span className="who" aria-label={row.from.map((id) => NAMES[id - 1] ?? w.ways.yours).join(', ')}>
            {row.from.map((id) => (
              <i key={id} className={id === REAL ? 'real' : undefined} style={{ background: colourOf(id, dark) }} />
            ))}
          </span>
        ) : null}
        <div className="what">
          {row.times > 1 ? <b className="times">{row.times}</b> : null}
          <span className={told ? 'text told' : 'text'}>{told ? told.text : row.text}</span>
          {told?.todo ? <span className="todo">{told.todo}</span> : null}
        </div>
        {at ? (
          <button
            type="button"
            className="where"
            data-tip={w.console.open}
            onClick={(e) => {
              e.stopPropagation();
              void openFile(at.spot?.file ?? at.at, at.spot?.line ?? at.line, at.spot?.column ?? at.column);
            }}
          >
            {shortOf(at.spot?.file ?? at.at)}:{at.spot?.line ?? at.line}
          </button>
        ) : null}
      </div>
      {open ? (
        <div className="more">
          {told ? <p className="raw">{row.text}</p> : null}
          {at?.spot?.around ? <Code lines={at.spot.around} line={at.spot.line} column={at.spot.column} /> : null}
          {steps.length > 1 ? (
            <ol className="steps">
              {(mine.length ? mine : steps).map((s, i) => (
                <li key={i}>
                  <button type="button" onClick={() => void openFile(s.spot?.file ?? s.at, s.spot?.line ?? s.line, s.spot?.column ?? s.column)}>
                    <span>{s.name ?? '…'}</span>
                    <small>
                      {s.spot?.file ?? s.at}:{s.spot?.line ?? s.line}
                    </small>
                  </button>
                </li>
              ))}
            </ol>
          ) : null}
        </div>
      ) : null}
    </div>
  );
});
