import { memo, useMemo } from 'react';
import { ICON_SLOTS } from '@/data/theme-icons';
import { THEME_LAYOUT_RANGES } from '@/data/theme-model';
import { Icon } from '../../icon.tsx';
import { use } from '../../store.ts';
import { useWords } from '../../words/index.ts';
import { Tools } from './colours.tsx';
import { design, put } from './design.ts';
import { side } from './find.ts';
import { SHAPES, type Knob } from './knobs.ts';
import { Pictures } from './pictures.tsx';
import { wornBy } from './worn.ts';

/** The shapes and the sizes. They are the same in the light and in the dark. */
export function Shapes() {
  const w = useWords();
  const { raw, pack, pictures } = use(design, (d) => d);
  const { dark } = use(side, (s) => s);
  const worn = useMemo(() => pack && wornBy(pack, dark), [pack, dark]);
  if (!worn) return null;
  const said = (typeof raw.layout === 'object' && raw.layout !== null ? raw.layout : {}) as Record<string, unknown>;
  return (
    <div className="painting">
      <Tools />
      <div className="scroll">
        {SHAPES.map(({ id, knobs }) => (
          <section key={id}>
            <h3>{w.design.parts[id]}</h3>
            {id === 'feel' ? <p className="painting-none">{w.design.feelMore}</p> : null}
            {knobs
              .filter((k) => !k.when || k.when(worn))
              .map((k) => (
                <Turn key={k.key} knob={k} value={worn.layout[k.key]} own={k.key in said} />
              ))}
            {id === 'icons' && (pictures.length || raw.icons) ? (
              <details>
                <summary>{w.design.pictures}</summary>
                {ICON_SLOTS.map((slot) => (
                  <Pictures key={slot} path={['icons', slot]} name={w.design.slot[slot]} />
                ))}
              </details>
            ) : null}
          </section>
        ))}
      </div>
    </div>
  );
}

/** The faces of the app, each written in itself. */
const FACES: Record<string, string> = { inter: 't-inter', nunito: 't-nunito', lora: 't-lora', space: 't-space', jetbrains: 't-jetbrains' };
const NAMES: Record<string, string> = { inter: 'Inter', nunito: 'Nunito', lora: 'Lora', space: 'Space Grotesk', jetbrains: 'JetBrains Mono' };

const Turn = memo(function Turn({ knob, value, own }: { knob: Knob; value: unknown; own: boolean }) {
  const w = useWords();
  const { key, kind } = knob;
  const name = w.design.knob[key];
  const set = (to: unknown) => put({ path: ['layout', key], value: to });
  const [least, most] = THEME_LAYOUT_RANGES[key] ?? [0, 1];
  const number = Number(value);
  return (
    <div className={own ? 'knob own' : 'knob'} data-kind={kind}>
      <span id={`knob-${key}`}>{name}</span>
      {kind === 'turn' ? (
        <input type="checkbox" role="switch" checked={!!value} aria-labelledby={`knob-${key}`} onChange={(e) => set(e.target.checked)} />
      ) : kind === 'slide' ? (
        <>
          <input
            type="range"
            min={least}
            max={most}
            step={knob.step}
            value={number}
            aria-labelledby={`knob-${key}`}
            style={{ '--at': `${((number - least) / (most - least)) * 100}%` } as React.CSSProperties}
            onChange={(e) => set(Number(Number(e.target.value).toFixed(2)))}
          />
          <output>{knob.as === '×' ? `${Math.round(number * 100)}%` : `${Number(number.toFixed(1))}${knob.as === '%' ? '%' : ''}`}</output>
        </>
      ) : (
        <div className="pick" role="radiogroup" aria-labelledby={`knob-${key}`}>
          {knob.of.map((it) => (
            <button
              key={it}
              type="button"
              role="radio"
              aria-checked={value === it}
              style={FACES[it] ? { fontFamily: FACES[it] } : undefined}
              onClick={() => set(it)}
            >
              {NAMES[it] ?? w.design.pick[`${key}.${it}`] ?? w.design.pick[it]}
            </button>
          ))}
        </div>
      )}
      {own ? (
        <button type="button" className="tool only" aria-label={`${w.design.own}: ${name}`} data-tip={w.design.own} onClick={() => set(undefined)}>
          <Icon name="close" size={14} />
        </button>
      ) : null}
    </div>
  );
});
