import { memo } from 'react';
import { PlayColors } from '@/constants/theme';
import { bytes, seconds as inSeconds } from '../../src/say.ts';
import { SLOWS } from '../actions.ts';
import { filmOf, LATE, lineOf } from '../frames.ts';
import { hands, host } from '../host.ts';
import { change, phones, those } from '../phones/all.ts';
import { Icon } from '../icon.tsx';
import { faceOf, REAL } from '../phones/people.ts';
import { GamePhone } from '../phones/game-phone.ts';
import type { Phone } from '../phones/phone.ts';
import { use } from '../store.ts';
import { ui } from '../ui.ts';
import { useWords } from '../words/index.ts';

const [W, H] = [400, 46];
/** The seconds in which the picture stood still, the worst first. */
const WORST = 5;

/** How it runs, phone by phone. The line is the thread of the platform: tight, all is well. */
export function Frames() {
  const w = useWords();
  const { list } = use(phones, (p) => p);
  const { picked, lang } = use(ui, (u) => u);
  const { round, device } = use(host, (h) => h);
  const canTouch = use(hands, (h) => h.here);
  const shown = picked ? list.filter((p) => p.id === picked) : list;
  const slow = use((shown[0] ?? list[0]).set, (s) => s.slow);
  return (
    <div className="scroll frames">
      {device?.seen ? <Film id={REAL} name={w.ways.yours} opened={null} alone={false} /> : null}
      {shown.map((p) => (
        <Of key={p.id} phone={p} alone={shown.length === 1} many={list.length > 1 || !!device?.seen} />
      ))}
      <section className="ways-slow">
        <h3>{w.slow}</h3>
        <div className="pick" role="radiogroup" aria-label={w.slow}>
          {SLOWS.map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={slow === n}
              disabled={!canTouch && n > 1}
              data-tip={w.slows[String(n)]}
              onClick={() => those().length && change({ slow: n })}
            >
              {n === 1 ? '1×' : `${n}×`}
            </button>
          ))}
        </div>
        <p>{canTouch ? w.frames.slowMore : w.frames.noHands}</p>
      </section>
      {round ? (
        <dl className="facts">
          <div>
            <dt>{w.frames.weight}</dt>
            <dd>{bytes(round.size, lang)}</dd>
            <small>{w.frames.weightMore}</small>
          </div>
        </dl>
      ) : null}
    </div>
  );
}

function Of({ phone, alone, many }: { phone: Phone; alone: boolean; many: boolean }) {
  const { openedIn } = use(phone.now, (n) => n);
  return <Film id={phone.id} name={many ? phone.name : null} opened={openedIn} alone={alone} />;
}

const Film = memo(function Film({ id, name, opened: openedIn, alone }: { id: number; name: string | null; opened: number | null; alone: boolean }) {
  const w = useWords();
  const lang = use(ui, (u) => u.lang);
  const { seconds, memory } = use(filmOf(id), (f) => f);
  const last = seconds.at(-1);
  const line = lineOf(seconds, W - 20, H);
  const worst = seconds.reduce((most, s) => Math.max(most, s.worst), 0);
  const late = seconds.filter((s) => s.worst > LATE).sort((a, b) => b.worst - a.worst);
  return (
    <section className="film">
      <header>
        {name ? (
          <h3>
            {id === REAL ? <Icon name="phone" size={17} /> : <img src={faceOf(id)} alt="" />}
            {name}
          </h3>
        ) : null}
        {last ? (
          <p>
            <strong className={last.fps < 30 ? 'low' : undefined}>{last.fps}</strong>
            {w.frames.perSecond}
          </p>
        ) : (
          <p>{w.frames.still}</p>
        )}
      </header>
      <svg
        viewBox={`-2 -8 ${W + 12} ${H + 16}`}
        className="film-line"
        role="img"
        aria-label={last ? `${last.fps} ${w.frames.perSecond}` : w.frames.still}
      >
        {[60, 30].map((fps) => (
          <g key={fps}>
            <path d={`M20 ${H * (1 - fps / 60)}H${W}`} stroke="var(--hair)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
            <text x={0} y={H * (1 - fps / 60) + 4} fontSize={11} fill="var(--soft)">
              {fps}
            </text>
          </g>
        ))}
        {line ? (
          <g transform="translate(20 0)" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d={line.d} stroke="var(--gold-under)" strokeWidth={4.4} />
            <path d={line.d} stroke={PlayColors.gold} strokeWidth={2.6} />
            <rect
              x={line.end.x - 4}
              y={line.end.y - 4}
              width={8}
              height={8}
              rx={1.3}
              transform={`rotate(45 ${line.end.x} ${line.end.y})`}
              fill={PlayColors.gold}
              stroke={PlayColors.goldInk}
            />
          </g>
        ) : null}
      </svg>
      <dl className="facts">
        <div data-tip={w.frames.openedMore(GamePhone.OPENS_WITHIN / 1000)}>
          <dt>{w.frames.opened}</dt>
          <dd>{openedIn === null ? '–' : inSeconds(openedIn, lang)}</dd>
        </div>
        <div data-tip={w.frames.worstMore}>
          <dt>{w.frames.worst}</dt>
          <dd className={worst > 100 ? 'low' : undefined}>{seconds.length ? inSeconds(worst, lang) : '–'}</dd>
        </div>
        <div>
          <dt>{w.frames.memory}</dt>
          <dd>{memory ? bytes(memory, lang) : '–'}</dd>
        </div>
      </dl>
      {alone && seconds.length ? (
        <div className="late">
          <h4>{w.frames.long}</h4>
          {late.length ? (
            <ol>
              {late.slice(0, WORST).map((s) => (
                <li key={s.at}>
                  <strong>{Math.round(s.worst)} ms</strong>
                  <span>{w.frames.ago(Math.round((Date.now() - s.at) / 1000))}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p>{w.frames.longNone}</p>
          )}
        </div>
      ) : null}
    </section>
  );
});
