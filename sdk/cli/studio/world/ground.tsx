import { useState } from 'react';
import { GROUNDS, type Ground } from '../../../world/src/format.ts';
import { SOILS } from '../../../world/src/seen/ground.ts';
import { linear, type Lab } from '../../../world/src/seen/color.ts';
import { BRUSH, resized, TOOLS } from '../../src/world/ground.ts';
import { MIX_NAMES, type Mix } from '../../src/world/nature.ts';
import { begin, RECIPE_NAMES, RECIPES, type Recipe } from '../../src/world/recipes.ts';
import type { IconName } from '../drawn.ts';
import { Icon } from '../icon.tsx';
import { use } from '../store.ts';
import { metres } from './hand.ts';
import { Slide } from './num.tsx';
import { now, say, work, type Brush } from './work.ts';
import { useWorldWords } from './words.ts';

const ICONS: Record<(typeof TOOLS)[number], IconName> = { up: 'raise', down: 'lower', smooth: 'calm', flat: 'remove', ramp: 'ramp', rough: 'pulse' };
const css = (lab: Lab) => {
  const [r, g, b] = linear(lab).map((v) => Math.round(255 * (v < 0.0031308 ? v * 12.92 : 1.055 * Math.max(0, v) ** (1 / 2.4) - 0.055)));
  return `rgb(${r},${g},${b})`;
};
const brush = (more: Partial<Brush>) => work.set((s) => ({ brush: { ...s.brush, ...more } }));

/** The clay: a hand to shape it, colours to paint it, what grows on it, and the sea around it. */
export function GroundPanel() {
  const w = useWorldWords();
  const b = use(work, (s) => s.brush);
  use(work, (s) => s.version);
  const { doc, view } = now();
  const { land } = doc;
  const [seed, setSeed] = useState<{ recipe: Recipe; n: number } | null>(null);
  const [grows, setGrows] = useState(true);
  const side = land?.side ?? 160;
  const start = (recipe: Recipe, n: number) => {
    // Another throw of the same die is the same step, and undoing it goes back to before the first.
    if (seed && doc.canUndo === 'land' && seed.recipe === recipe) doc.undo();
    begin(doc, recipe, n, { side: Math.min(240, Math.max(90, side)), grows });
    setSeed({ recipe, n });
    const { middle, r } = view.whole();
    view.eye.look(middle, r, { pitch: 34 });
  };
  const wet = (high: number, done: boolean) => {
    if (!land) return;
    view.flood(high);
    if (done && high !== land.water) doc.setLand({ ...land, water: high }, 'water');
  };
  const places = (
    <section>
      <h3>{w.begins}</h3>
      {land ? <p className="w-small">{w.beginsMore}</p> : null}
      <div className="w-recipes">
        {RECIPES.map((r) => (
          <button key={r} type="button" className="w-recipe" aria-pressed={seed?.recipe === r} onClick={() => start(r, seed?.recipe === r ? seed.n + 1 : 1 + Math.floor(Math.random() * 999))}>
            <Shape of={r} />
            {say(RECIPE_NAMES[r])}
          </button>
        ))}
      </div>
      <div className="w-row">
        <button type="button" className="tool w-wide" disabled={!seed} onClick={() => seed && start(seed.recipe, seed.n + 1)}>
          <Icon name="dice" />
          {w.another}
        </button>
      </div>
      <label className="w-check">
        <input type="checkbox" checked={grows} onChange={(e) => setGrows(e.currentTarget.checked)} />
        {w.grows}
      </label>
    </section>
  );
  if (!land)
    return (
      <div className="w-scroll">
        <p className="w-small first">{w.noLand}</p>
        {places}
      </div>
    );
  return (
    <div className="w-scroll">
      <section>
        <div className="w-tools" role="radiogroup" aria-label={w.modes.ground}>
          {TOOLS.map((t) => (
            <button key={t} type="button" role="radio" aria-checked={b.tool === t} data-tip={w.toolsMore[t]} onClick={() => brush({ tool: t })}>
              <Icon name={ICONS[t]} size={20} />
              {w.tools[t]}
            </button>
          ))}
        </div>
        <Slide label={w.brushSize} shown={metres(b.r)} value={Math.sqrt((b.r - BRUSH.least) / (BRUSH.most - BRUSH.least))} onChange={(v) => brush({ r: BRUSH.least + v * v * (BRUSH.most - BRUSH.least) })} />
        {b.tool === 'paint' || b.tool === 'ramp' ? null : <Slide label={w.brushMuch} shown={`${Math.round(b.much * 100)}%`} value={b.much} min={0.1} onChange={(much) => brush({ much })} />}
      </section>
      <section>
        <h3>{w.paint}</h3>
        <div className="w-soils" role="radiogroup" aria-label={w.paint}>
          {GROUNDS.map((k: Ground) => {
            const [one, two, three] = SOILS[k].colors.map(css);
            return (
              <button key={k} type="button" role="radio" aria-checked={b.tool === 'paint' && b.kind === k} onClick={() => brush({ tool: 'paint', kind: k, r: b.tool === 'paint' ? b.r : Math.min(b.r, 4) })}>
                <i style={{ background: `radial-gradient(circle at 30% 30%, ${two} 0 24%, transparent 25%), radial-gradient(circle at 72% 64%, ${three} 0 18%, transparent 19%), ${one}` }} />
                {w.kinds[k]}
              </button>
            );
          })}
        </div>
      </section>
      <section>
        <h3>{w.sow}</h3>
        <div className="w-mixes" role="radiogroup" aria-label={w.sow}>
          {(Object.keys(MIX_NAMES) as Mix[]).map((m) => (
            <button key={m} type="button" role="radio" aria-checked={b.tool === 'sow' && b.mix === m} data-tip={w.sowMore} onClick={() => brush({ tool: 'sow', mix: m })}>
              {say(MIX_NAMES[m])}
            </button>
          ))}
        </div>
      </section>
      <section>
        <h3>{w.water}</h3>
        <label className="w-check">
          <input type="checkbox" checked={land.water !== null} onChange={(e) => doc.setLand({ ...land, water: e.currentTarget.checked ? 0 : null }, 'water')} />
          {w.water}
        </label>
        {land.water === null ? null : <Water key={land.water} high={land.water} onMove={wet} />}
      </section>
      {places}
      <section>
        <h3>{w.side}</h3>
        <div className="w-mixes" role="radiogroup" aria-label={w.side}>
          {([90, 160, 240] as const).map((s) => (
            <button key={s} type="button" role="radio" aria-checked={Math.abs(land.side - s) < 26} onClick={() => doc.setLand(resized(land, s), 'land')}>
              {w.sides[s]}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
function Water({ high, onMove }: { high: number; onMove(high: number, done: boolean): void }) {
  const w = useWorldWords();
  const [at, setAt] = useState(high);
  return (
    <Slide
      label={w.waterHigh}
      shown={metres(at)}
      value={at}
      min={-6}
      max={14}
      step={0.1}
      onChange={(v) => {
        setAt(v);
        onMove(v, false);
      }}
      onEnd={() => onMove(at, true)}
    />
  );
}
/** Each place as a line of the horizon. */
function Shape({ of }: { of: Recipe }) {
  const d = {
    island: 'M4 25c7 0 8-5 13-7 4-2 5-9 9-9s5 8 9 10 7 6 13 6',
    hills: 'M2 24c6-8 11-8 16-2 5-12 12-14 17-3 4-5 9-5 13 2',
    canyon: 'M2 9h12c3 0 2 6 5 7s2 9 5 9h4c3 0 2-8 5-9s2-7 5-7h12',
    flat: 'M2 21c10-2 16 1 24 0s14-1 24 0',
    sky: 'M8 12h16c-1 6-5 9-8 12-3-3-7-6-8-12M32 19h12c-1 4-3 6-6 9-3-3-5-5-6-9',
  }[of];
  return (
    <svg width="52" height="34" viewBox="0 0 52 34" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
      {of === 'island' ? <path d="M3 30c3-2 5-2 8 0s5 2 8 0 5-2 8 0 5 2 8 0 5-2 8 0 4 1 6 0" opacity=".45" /> : null}
    </svg>
  );
}
