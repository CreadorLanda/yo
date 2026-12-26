import { SEEN_MS } from '@/data/lens/gauge';
import { Icon } from '../../icon.tsx';
import { phones } from '../../phones/all.ts';
import { use } from '../../store.ts';
import { ui } from '../../ui.ts';
import { useWords } from '../../words/index.ts';
import type { FilterPhone } from './filter-phone.ts';
import { placesOf, recipe, sliders } from './recipe.ts';

/** What the person can change of the filter, as the app offers it, and what it asks of the card. */
export function Sliders() {
  const w = useWords();
  const lang = use(ui, (u) => u.lang);
  const { controls } = use(recipe, (r) => r);
  const { at } = use(sliders, (s) => s);
  const places = placesOf(controls, at);
  const put = (id: string, to: number | undefined) => {
    const { [id]: _was, ...rest } = at;
    sliders.set({ at: to === undefined ? rest : { ...rest, [id]: to } });
  };
  return (
    <div className="painting">
      <div className="scroll">
        <section>
          <h3>{w.filter.sliders}</h3>
          <p className="painting-none">{controls.length ? w.filter.slidersMore : w.filter.noSliders}</p>
          {controls.map((c, i) => {
            const own = places[i] !== c.start;
            const much = (places[i] - c.min) / (c.max - c.min);
            return (
              <div key={c.id} className={own ? 'knob own' : 'knob'} data-kind="slide">
                <span id={`f-${c.id}`}>{c.name[lang]}</span>
                <input
                  type="range"
                  min={c.min}
                  max={c.max}
                  step={(c.max - c.min) / 200}
                  value={places[i]}
                  aria-labelledby={`f-${c.id}`}
                  style={{ '--at': `${much * 100}%` } as React.CSSProperties}
                  onChange={(e) => put(c.id, Number(e.target.value))}
                />
                <output>{Math.round(much * 100)}</output>
                {own ? (
                  <button type="button" className="tool only" aria-label={`${w.filter.reset}: ${c.name[lang]}`} data-tip={w.filter.reset} onClick={() => put(c.id, undefined)}>
                    <Icon name="close" size={14} />
                  </button>
                ) : null}
              </div>
            );
          })}
        </section>
        <section>
          <h3>{w.filter.another}</h3>
          <p className="painting-none">{w.filter.anotherMore}</p>
          <button type="button" className="f-again" onClick={() => sliders.set({ seed: Math.random() })}>
            {w.filter.anotherGo}
          </button>
        </section>
        <Cost />
      </div>
    </div>
  );
}

function Cost() {
  const w = useWords();
  const first = use(phones, (p) => p.list[0]) as FilterPhone | undefined;
  return first ? <Took phone={first} words={w.filter} /> : null;
}
function Took({ phone, words }: { phone: FilterPhone; words: ReturnType<typeof useWords>['filter'] }) {
  const { took } = use(phone.card, (c) => c);
  const much = took === null ? 0 : Math.min(1, took / SEEN_MS);
  return (
    <section>
      <h3>{words.cost}</h3>
      <div className={took !== null && took > SEEN_MS ? 'f-cost much' : 'f-cost'} role="img" aria-label={took === null ? words.noCost : words.took(took, SEEN_MS)}>
        <i style={{ width: `${much * 100}%` }} />
      </div>
      <p className="painting-none">{took === null ? words.noCost : words.took(took, SEEN_MS)}</p>
    </section>
  );
}
