import { memo } from 'react';
import { PlayColors } from '@/constants/theme';
import { bytes } from '../../../src/say.ts';
import { host } from '../../host.ts';
import { phones } from '../../phones/all.ts';
import { faceOf } from '../../phones/people.ts';
import { use } from '../../store.ts';
import { ui } from '../../ui.ts';
import { useWords } from '../../words/index.ts';
import { HOLDS, type ModPhone } from './mod-phone.ts';

const [W, H] = [400, 46];
const MINUTE = 120;

/** What a mod takes from a phone, against what the app lets it have: the time of the processor, memory, and how much there is to draw. */
export function Effort() {
  const w = useWords();
  const { list } = use(phones, (p) => p);
  const { picked, lang } = use(ui, (u) => u);
  const round = use(host, (h) => h.round);
  const shown = picked ? list.filter((p) => p.id === picked) : list;
  return (
    <div className="scroll frames">
      {shown.map((p) => (
        <One key={p.id} phone={p as ModPhone} many={list.length > 1} />
      ))}
      {round ? (
        <dl className="facts">
          <div>
            <dt>{w.frames.weight}</dt>
            <dd>{bytes(round.size, lang)}</dd>
            <small>{w.mod.weightMore}</small>
          </div>
        </dl>
      ) : null}
    </div>
  );
}

const One = memo(function One({ phone, many }: { phone: ModPhone; many: boolean }) {
  const w = useWords();
  const lang = use(ui, (u) => u.lang);
  const { health, frames } = use(phone.effort, (e) => e);
  const { openedIn } = use(phone.now, (n) => n);
  const last = health.at(-1);
  const step = W / (MINUTE - 1);
  const x = (i: number) => W - step * (health.length - 1 - i);
  const y = (busy: number) => H * (1 - Math.min(1, busy));
  const d = health.map((it, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(it.busy).toFixed(1)}`).join('');
  const frame = frames.length ? frames.reduce((n, f) => n + f, 0) / frames.length : null;
  const share = (n: number) => `${Math.round(n * 100)}%`;
  return (
    <section className="film">
      <header>
        {many ? (
          <h3>
            <img src={faceOf(phone.id)} alt="" />
            {phone.name}
          </h3>
        ) : null}
        <p>
          <strong className={last && last.busy > HOLDS.busy ? 'low' : undefined}>{last ? share(last.busy) : '–'}</strong>
          {w.mod.busy}
        </p>
      </header>
      <svg viewBox={`-2 -8 ${W + 12} ${H + 16}`} className="film-line" role="img" aria-label={last ? `${share(last.busy)} ${w.mod.busy}` : ''}>
        <path d={`M30 ${y(HOLDS.busy)}H${W}`} stroke="var(--hair)" vectorEffect="non-scaling-stroke" />
        <text x={0} y={y(HOLDS.busy) + 4} fontSize={11} fill="var(--soft)">
          {share(HOLDS.busy)}
        </text>
        {last ? (
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d={d} stroke="var(--gold-under)" strokeWidth={4.4} />
            <path d={d} stroke={PlayColors.gold} strokeWidth={2.6} />
            <rect
              x={W - 4}
              y={y(last.busy) - 4}
              width={8}
              height={8}
              rx={1.3}
              transform={`rotate(45 ${W} ${y(last.busy)})`}
              fill={PlayColors.gold}
              stroke={PlayColors.goldInk}
            />
          </g>
        ) : null}
      </svg>
      <dl className="facts">
        <div data-tip={w.mod.memoryMore}>
          <dt>{w.frames.memory}</dt>
          <dd className={last && last.memory > HOLDS.memory * 0.8 ? 'low' : undefined}>{last ? bytes(last.memory, lang) : '–'}</dd>
          <small>{w.mod.of(bytes(HOLDS.memory, lang))}</small>
        </div>
        <div data-tip={w.mod.nodesMore}>
          <dt>{w.mod.nodes}</dt>
          <dd className={last && last.nodes > HOLDS.nodes * 0.8 ? 'low' : undefined}>{last ? last.nodes.toLocaleString(lang) : '–'}</dd>
          <small>{w.mod.of(HOLDS.nodes.toLocaleString(lang))}</small>
        </div>
        <div>
          <dt>{frame === null ? w.mod.up : w.mod.frame}</dt>
          <dd className={frame !== null && frame > 16 ? 'low' : undefined}>
            {frame === null ? (openedIn === null ? '–' : `${openedIn} ms`) : `${frame.toFixed(1)} ms`}
          </dd>
        </div>
      </dl>
    </section>
  );
});
