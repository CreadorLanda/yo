import { useEffect, useState } from 'react';
import { SKIES } from '../../../world/src/format.ts';
import { dress } from '../../../games/src/colors.ts';
import { phones } from '../phones/all.ts';
import { lookOf } from '../phones/themes.ts';
import { use } from '../store.ts';
import { Slide } from './num.tsx';
import { drawLights, lights } from './pictures.ts';
import { now, work } from './work.ts';
import { useWorldWords } from './words.ts';

/** The hour of the day and the air, each with a picture of this very world in that light. */
export function AirPanel() {
  const w = useWorldWords();
  use(work, (s) => s.version);
  const all = use(lights, (l) => l.all);
  const { doc } = now();
  const { sky } = doc;
  useEffect(() => {
    const first = phones.get().list[0]?.set.get();
    const dark = first?.dark ?? false;
    void drawLights(dress(lookOf(first?.theme ?? 'official-default', dark).colors.primary, dark)).catch(() => {});
  }, []);
  return (
    <div className="w-scroll">
      <section>
        <div className="w-looks" role="radiogroup" aria-label={w.modes.air}>
          {SKIES.map((look) => (
            <button key={look} type="button" role="radio" aria-checked={sky.look === look} onClick={() => doc.set({ sky: { ...sky, look } })}>
              <span>{all[look] ? <img src={all[look]} alt="" /> : null}</span>
              {w.looks[look]}
            </button>
          ))}
        </div>
        <p className="w-small">{w.looksMore}</p>
      </section>
      <section>
        {(['clouds', 'haze', 'wind'] as const).map((k) => (
          <Air key={`${k} ${sky[k]}`} label={w[k]} value={sky[k]} onDone={(v) => doc.step('air', () => doc.set({ sky: { ...doc.sky, [k]: v } }), `air ${k}`)} />
        ))}
      </section>
    </div>
  );
}
/** The light is made again for each value, so it is when the hand rests or lets go that the world hears of it. */
function Air({ label, value, onDone }: { label: string; value: number; onDone(v: number): void }) {
  const [at, setAt] = useState(value);
  useEffect(() => {
    if (at === value) return;
    const rests = setTimeout(() => onDone(at), 160);
    return () => clearTimeout(rests);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the hand is all that matters here
  }, [at]);
  return <Slide label={label} value={at} shown={`${Math.round(at * 100)}%`} onChange={(v) => setAt(Math.round(v * 100) / 100)} />;
}
