import { memo, useEffect, useState } from 'react';
import { bytes } from '../../src/say.ts';
import { Icon } from '../icon.tsx';
import type { Phone } from '../phones/phone.ts';
import { use } from '../store.ts';
import { ui } from '../ui.ts';
import { useWords } from '../words/index.ts';
import { Empty } from './console.tsx';
import { useOne, Who } from './who.tsx';

const ROOM = 64 * 1024;

/** What the game keeps on a phone: seen, changed by hand, or emptied, to see how it begins for somebody new. */
export function Kept() {
  const one = useOne();
  return (
    <div className="scroll">
      <Who />
      {one ? <Box key={one.id} phone={one} /> : null}
    </div>
  );
}

function Box({ phone }: { phone: Phone }) {
  const w = useWords();
  const lang = use(ui, (u) => u.lang);
  const { all } = use(phone.box, (b) => b);
  /** Changed here, and the game does not know yet. */
  const [stale, setStale] = useState(false);
  const keys = Object.keys(all).sort();
  if (!keys.length && !stale) return <Empty title={w.kept.empty} more={w.kept.emptyMore} />;
  const used = JSON.stringify(all).length;
  const put = (key: string, value: unknown) => {
    phone.keeps(key, value);
    setStale(true);
  };
  return (
    <div className="kept">
      <div className="kept-top">
        <p>{w.kept.of(bytes(used, lang))}</p>
        <meter min={0} max={ROOM} value={used} aria-label={w.tabs.kept} />
        <button type="button" className="tool" disabled={!keys.length} onClick={() => keys.forEach((k) => put(k, undefined))}>
          <Icon name="trash" size={16} />
          {w.kept.wipe}
        </button>
      </div>
      {stale ? (
        <div className="stale" role="status">
          <p>{w.kept.needsReload}</p>
          <button
            type="button"
            className="tool on"
            onClick={() => {
              setStale(false);
              phone.again();
            }}
          >
            <Icon name="refresh" size={16} />
            {w.app.again}
          </button>
        </div>
      ) : null}
      <dl>
        {keys.map((key) => (
          <Thing key={key} name={key} value={all[key]} onPut={put} />
        ))}
      </dl>
    </div>
  );
}

const Thing = memo(function Thing({ name, value, onPut }: { name: string; value: unknown; onPut: (key: string, value: unknown) => void }) {
  const w = useWords();
  const said = JSON.stringify(value, null, 2) ?? 'null';
  const [text, setText] = useState(said);
  const [wrong, setWrong] = useState(false);
  // The game goes on writing while it is looked at, but not over somebody who is writing here.
  const [writing, setWriting] = useState(false);
  useEffect(() => {
    if (!writing) setText(said);
  }, [said, writing]);
  const save = () => {
    setWriting(false);
    if (text === said) return setWrong(false);
    try {
      onPut(name, JSON.parse(text));
      setWrong(false);
    } catch {
      setWriting(true);
      setWrong(true);
    }
  };
  return (
    <div className={wrong ? 'thing wrong' : 'thing'}>
      <dt>{name}</dt>
      <dd>
        <textarea
          value={text}
          rows={Math.min(12, text.split('\n').length)}
          spellCheck={false}
          aria-label={name}
          aria-invalid={wrong}
          onFocus={() => setWriting(true)}
          onChange={(e) => setText(e.target.value)}
          onBlur={save}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              save();
            } else if (e.key === 'Escape') {
              setText(said);
              setWrong(false);
              e.currentTarget.blur();
            }
          }}
        />
        {wrong ? <small>{w.kept.notJson}</small> : null}
      </dd>
      <button type="button" className="tool only" aria-label={`${w.kept.remove} ${name}`} data-tip={w.kept.remove} onClick={() => onPut(name, undefined)}>
        <Icon name="close" size={16} />
      </button>
    </div>
  );
});
