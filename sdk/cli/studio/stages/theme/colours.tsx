import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { over, toRgba } from '@/data/color-math';
import { THEME_PACKS } from '@/data/theme-packs';
import { Icon } from '../../icon.tsx';
import { MenuButton } from '../../menu.tsx';
import { Drop } from '../../dock.tsx';
import { those } from '../../phones/all.ts';
import { use } from '../../store.ts';
import { ui } from '../../ui.ts';
import { useWords } from '../../words/index.ts';
import { design, put, redo, steps, undo, type Edit } from './design.ts';
import { find, finding, side } from './find.ts';
import { COLOURS, type Colour } from './knobs.ts';
import { Pictures } from './pictures.tsx';
import { hardToRead, hexOf, withThrough, wornBy, type Hard, type Part, type Worn } from './worn.ts';

const isRaw = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
/** Whether the file says it, or the app has its own. */
const said = (raw: Record<string, unknown>, part: Part, scheme: string, key: string): boolean => {
  const of = isRaw(raw[part]) ? (raw[part] as Record<string, unknown>)[scheme] : undefined;
  return isRaw(of) && typeof of[key] === 'string';
};
const colourIn = (worn: Worn, { part, key }: Colour): string => (part === 'tokens' ? worn.colors[key] : worn.chat[key]) || worn.colors.surface;

export function Colours() {
  const w = useWords();
  const { raw, pack } = use(design, (d) => d);
  const picked = use(ui, (u) => u.picked);
  const { dark } = use(side, (s) => s);
  const { found, looks } = use(finding, (f) => f);
  const worn = useMemo(() => pack && wornBy(pack, dark), [pack, dark]);
  // Whoever picks a phone wants to paint what it shows.
  useEffect(() => {
    const one = picked && those()[0];
    if (one) side.set({ dark: one.set.get().dark });
  }, [picked]);
  if (!worn) return null;
  const scheme = dark ? 'dark' : 'light';
  const hard = hardToRead(worn);
  const set = (part: Part, key: string, value: string | undefined): Edit => ({ path: [part, scheme, key], value });
  const fix = (all: readonly Hard[]) => put(...all.map((h) => set(h.part, h.ink, h.better)));
  return (
    <div className="painting">
      <Tools>
        <div className="pick" role="radiogroup" aria-label={`${w.light} / ${w.dark}`}>
          {[false, true].map((it) => (
            <button key={String(it)} type="button" role="radio" aria-checked={dark === it} onClick={() => side.set({ dark: it })}>
              {it ? w.dark : w.light}
            </button>
          ))}
        </div>
      </Tools>
      {looks ? (
        <p className="finds-say" role="status">
          <Icon name="dropper" size={16} />
          {w.design.finds}
        </p>
      ) : null}
      <div className="scroll">
        {hard.length ? (
          <section className="hard">
            <header>
              <h3>{w.design.hard(hard.length)}</h3>
              {hard.length > 1 ? (
                <button type="button" className="tool" onClick={() => fix(hard)}>
                  {w.design.fixAll}
                </button>
              ) : null}
            </header>
            <ul>
              {hard.map((h) => (
                <li key={h.part + h.ink}>
                  <b style={{ color: h.color, background: h.on }}>Aa</b>
                  <p>
                    <strong>{w.design.colour[h.ink]}</strong>
                    {w.design.ratio(h.ratio.toFixed(1).replace('.', document.documentElement.lang === 'pt' ? ',' : '.'))}
                  </p>
                  <button type="button" className="tool" onClick={() => fix([h])}>
                    <b style={{ color: h.better, background: h.on }}>Aa</b>
                    {w.design.fix}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {COLOURS.map(({ id, colours }) => (
          <section key={id}>
            <h3>{w.design.grounds[id]}</h3>
            {colours
              .filter((c) => !c.when || c.when(worn))
              .map((c) => (
                <Row
                  key={c.key}
                  id={c.key}
                  name={w.design.colour[c.key]}
                  value={colourIn(worn, c)}
                  own={said(raw, c.part, scheme, c.key)}
                  found={found.keys.includes(c.key) ? found.n : 0}
                  first={found.keys[0] === c.key}
                  onPut={(value) => put(set(c.part, c.key, value))}
                />
              ))}
            {id === 'chat' ? <Pictures path={['chat', scheme, 'wallpaperImage']} name={w.design.picture} /> : null}
          </section>
        ))}
      </div>
    </div>
  );
}

/** What both tabs of a theme have on top. */
export function Tools({ children }: { children?: React.ReactNode }) {
  const w = useWords();
  const { back, there } = use(steps, (s) => s);
  const { looks } = use(finding, (f) => f);
  const { dark } = use(side, (s) => s);
  const starts = () =>
    THEME_PACKS.map((p) => ({
      id: p.id,
      name: p.name,
      mark: <Drop theme={p.id} dark={dark} />,
      run: () => put({ path: ['tokens'], value: p.tokens }, { path: ['chat'], value: p.chat }, { path: ['layout'], value: p.layout }),
    }));
  return (
    <div className="tools painting-tools">
      {children}
      <span className="gap" />
      <button
        type="button"
        className="tool only"
        aria-label={w.design.find}
        data-tip={w.design.find}
        data-keys="I"
        aria-pressed={looks}
        onClick={find}
      >
        <Icon name="dropper" />
      </button>
      <MenuButton label={w.design.from} items={starts} name="starts" wide={236} className="tool only">
        <Icon name="palette" />
      </MenuButton>
      <button
        type="button"
        className="tool only"
        aria-label={w.design.undo}
        data-tip={w.design.undo}
        data-keys="Ctrl+Z"
        disabled={!back}
        onClick={undo}
      >
        <Icon name="undo" />
      </button>
      <button
        type="button"
        className="tool only"
        aria-label={w.design.redo}
        data-tip={w.design.redo}
        data-keys="Ctrl+Shift+Z"
        disabled={!there}
        onClick={redo}
      >
        <Icon name="redo" />
      </button>
    </div>
  );
}

type OfRow = { id: string; name: string; value: string; own: boolean; found: number; first: boolean; onPut: (value: string | undefined) => void };
const Row = memo(
  function Row({ name, value, own, found, first, onPut }: OfRow) {
    const w = useWords();
    const at = useRef<HTMLDivElement>(null);
    useEffect(() => {
      if (!found) return;
      if (first) at.current!.scrollIntoView({ block: 'center', behavior: 'smooth' });
      at.current!.animate([{ background: 'var(--tint)' }, { background: 'var(--tint)', offset: 0.6 }, { background: 'transparent' }], 1600);
    }, [found, first]);
    const solid = over(value, '#FFFFFF');
    return (
      <div ref={at} className={own ? 'colour own' : 'colour'}>
        <label>
          <i style={{ '--it': value } as React.CSSProperties}>
            <input
              type="color"
              value={toRgba(value)[3] < 1 ? hexOf(value).slice(0, 7).toLowerCase() : solid}
              aria-label={name}
              onChange={(e) => onPut(withThrough(e.target.value, value))}
            />
          </i>
          {name}
        </label>
        <Hex name={name} value={value} onPut={onPut} />
        {own ? (
          <button
            type="button"
            className="tool only"
            aria-label={`${w.design.own}: ${name}`}
            data-tip={w.design.own}
            onClick={() => onPut(undefined)}
          >
            <Icon name="close" size={14} />
          </button>
        ) : null}
      </div>
    );
  },
  (a, b) => a.value === b.value && a.own === b.own && a.found === b.found && a.name === b.name && a.id === b.id,
);

const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
function Hex({ name, value, onPut }: { name: string; value: string; onPut: (value: string) => void }) {
  const w = useWords();
  const is = hexOf(value);
  const [text, setText] = useState<string | null>(null);
  const write = (said: string) => {
    setText(said);
    const hex = HEX.exec(said.trim())?.[1];
    // Three letters may be the beginning of six.
    if (hex && hex.length > 3) onPut(hexOf(`#${hex}`));
  };
  const end = () => {
    const hex = text === null ? undefined : HEX.exec(text.trim())?.[1];
    if (hex?.length === 3) onPut(hexOf(`#${hex}`));
    setText(null);
  };
  return (
    <input
      className="hex"
      value={text ?? is}
      spellCheck={false}
      maxLength={9}
      aria-label={w.design.hex(name)}
      aria-invalid={text !== null && !HEX.test(text.trim())}
      onFocus={(e) => e.target.select()}
      onChange={(e) => write(e.target.value)}
      onBlur={end}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur();
      }}
    />
  );
}
