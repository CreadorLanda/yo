import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { MESSAGE_MOST, OWN_MOST, STATE_MOST, type RoomLook } from '@/data/web-games/room';
import { bytes } from '../../src/say.ts';
import { asksFor } from '../game.ts';
import { Icon } from '../icon.tsx';
import { isCalm } from '../look.ts';
import { phones } from '../phones/all.ts';
import { faceOf, NAMES } from '../phones/people.ts';
import { table, together } from '../phones/game-phone.ts';
import type { Phone } from '../phones/phone.ts';
import type { Rate, Word } from '../phones/table.ts';
import { use } from '../store.ts';
import { ui } from '../ui.ts';
import { useWords } from '../words/index.ts';
import { Empty } from './console.tsx';
import { useOne } from './who.tsx';

/** The room is looked at this often, which is as quick as an eye can read. */
const LOOKS_EVERY = 100;
/** A value on its way is another one for a moment. After this long, the phones do not agree. */
const APART_AFTER = 900;
/** What each packet costs besides what is in it: its seal, and its way through the network. */
const WRAPPING = 100;
const TEN_MINUTES = 600;

type Seen = {
  look: RoomLook;
  /** Names whose value another phone does not have, and which phones. */
  apart: ReadonlyMap<string, readonly number[]>;
  /** Who is who, by the id that the game knows. */
  who: ReadonlyMap<string, number>;
};

/** What one phone knows of the room, again and again. */
function useRoom(phone: Phone | undefined): Seen | null {
  const [seen, setSeen] = useState<Seen | null>(null);
  const since = useRef(new Map<string, number>());
  useEffect(() => {
    if (!phone) return setSeen(null);
    since.current.clear();
    const at = () => {
      const look = table.look(phone.id);
      if (!look) return setSeen(null);
      const others = phones.get().list.filter((p) => p !== phone && p.reached && table.has(p.id));
      const who = new Map(
        [phone, ...others, ...phones.get().list].flatMap((p) => (table.personOf(p.id) ? [[table.personOf(p.id)!.id, p.id] as const] : [])),
      );
      const apart = new Map<string, number[]>();
      const now = performance.now();
      if (phone.reached && look.stage === 'in')
        for (const other of others) {
          const theirs = table.look(other.id);
          if (theirs?.stage !== 'in') continue;
          for (const key of new Set([...Object.keys(look.state), ...Object.keys(theirs.state)])) {
            const it = `${other.id} ${key}`;
            if (JSON.stringify(look.state[key]) === JSON.stringify(theirs.state[key])) since.current.delete(it);
            else if (!since.current.has(it)) since.current.set(it, now);
            else if (now - since.current.get(it)! > APART_AFTER) apart.set(key, [...(apart.get(key) ?? []), other.id]);
          }
        }
      setSeen({ look, apart, who });
    };
    at();
    const clock = setInterval(() => !document.hidden && at(), LOOKS_EVERY);
    return () => clearInterval(clock);
  }, [phone]);
  return seen;
}

/** Who is in the room, what everybody knows, and what is being said, as one phone sees it. */
export function Room() {
  const w = useWords();
  const { list } = use(phones, (p) => p);
  const picked = useOne();
  const { seated } = use(table.now, (t) => t);
  // The one that is picked, or whoever is there.
  const one = picked && seated.has(picked.id) ? picked : list.find((p) => seated.has(p.id));
  const seen = useRoom(one);
  if (!asksFor('rooms')) return <Empty title={w.room.alone} more={w.room.aloneMore} />;
  return (
    <div className="scroll room">
      {seated.size ? <People list={list} one={one} /> : <Empty title={w.room.none} more={w.room.noneMore} />}
      {seen && one ? (
        <>
          <Shared seen={seen} />
          <Owns seen={seen} one={one} />
          <Said />
        </>
      ) : null}
      <Together />
    </div>
  );
}

const zero: Rate = { out: { packets: 0, letters: 0 }, in: { packets: 0, letters: 0 }, said: 0 };

function People({ list, one }: { list: readonly Phone[]; one: Phone | undefined }) {
  const w = useWords();
  const { all } = use(table.rates, (r) => r);
  const lang = use(ui, (u) => u.lang);
  const costs = Math.max(0, ...[...all.values()].map((r) => r.in.letters + r.out.letters + (r.in.packets + r.out.packets) * WRAPPING));
  return (
    <section className="room-people">
      <ul>
        {list.map((p) => (
          <Somebody key={p.id} phone={p} rate={all.get(p.id) ?? zero} seen={p === one} />
        ))}
      </ul>
      {costs > 60 ? <p className="costs">{w.room.costs(bytes(costs * TEN_MINUTES, lang))}</p> : null}
    </section>
  );
}

const Somebody = memo(function Somebody({ phone, rate, seen }: { phone: Phone; rate: Rate; seen: boolean }) {
  const w = useWords();
  const lang = use(ui, (u) => u.lang);
  const { seated, decides } = use(table.now, (t) => t);
  const { fallen, open } = use(phone.now, (n) => n);
  const { net } = use(phone.set, (s) => s);
  const how = seated.get(phone.id);
  const seat = table.personOf(phone.id)?.seat;
  const words = !how
    ? open
      ? w.room.out
      : w.left
    : how === 'fell'
      ? fallen
        ? w.room.fell
        : net === 'none'
          ? w.offline
          : w.room.fell
      : how === 'watches'
        ? w.watches
        : w.room.seat((seat ?? 0) + 1);
  return (
    <li className={`somebody ${how ?? 'out'}`}>
      <button type="button" className="name" aria-pressed={seen} onClick={() => ui.set({ picked: phone.id })} data-tip={w.room.asSeen(phone.name)}>
        <img src={faceOf(phone.id)} alt="" />
        <strong>{phone.name}</strong>
        <span>{words}</span>
        {decides.has(phone.id) ? <i className="knot-of" role="img" aria-label={w.host} data-tip={w.room.decides} /> : null}
      </button>
      {how && how !== 'fell' ? (
        <span className="rate" data-tip={w.room.says(Math.round(rate.said), Math.round(rate.out.packets))}>
          <Icon name="up" size={13} />
          {bytes(rate.out.letters, lang)}
          <Icon name="down" size={13} />
          {bytes(rate.in.letters, lang)}
        </span>
      ) : null}
      {how ? (
        <button
          type="button"
          className="tool only"
          aria-label={`${w.fall}: ${phone.name}`}
          data-tip={w.fall}
          disabled={!!fallen}
          onClick={() => phone.fall(10_000)}
        >
          <Icon name="offline" size={16} />
        </button>
      ) : (
        <button type="button" className="tool" onClick={() => phone.enter({ room: true })}>
          {w.app.comeIn}
        </button>
      )}
      {how ? (
        <button
          type="button"
          className="tool only"
          aria-label={`${how === 'watches' ? w.play : w.watch}: ${phone.name}`}
          data-tip={how === 'watches' ? w.play : w.watch}
          onClick={() => phone.watch(how !== 'watches')}
        >
          <Icon name={how === 'watches' ? 'play' : 'eye'} size={16} />
        </button>
      ) : null}
    </li>
  );
});

function Shared({ seen: { look, apart, who } }: { seen: Seen }) {
  const w = useWords();
  const lang = use(ui, (u) => u.lang);
  const keys = Object.keys(look.state).sort();
  const used = JSON.stringify(look.state).length;
  return (
    <section>
      <header>
        <h3>{w.room.all}</h3>
        <span className={used > STATE_MOST * 0.8 ? 'low' : undefined}>{w.room.of(bytes(used, lang), bytes(STATE_MOST, lang))}</span>
      </header>
      {keys.length ? (
        <dl className="tree">
          {keys.map((key) => (
            <Branch key={key} name={key} value={look.state[key]} who={who} apart={apart.get(key)} />
          ))}
        </dl>
      ) : (
        <p className="nothing">{w.room.allMore}</p>
      )}
    </section>
  );
}

function Owns({ seen: { look, who }, one }: { seen: Seen; one: Phone }) {
  const w = useWords();
  const lang = use(ui, (u) => u.lang);
  const all = Object.entries(look.mine)
    .map(([id, mine]) => ({ id: who.get(id) ?? 0, mine }))
    .filter((p) => p.id && Object.keys(p.mine).length)
    .sort((a, b) => a.id - b.id);
  if (!all.length) return null;
  const most = Math.max(...all.map((p) => JSON.stringify(p.mine).length));
  return (
    <section>
      <header>
        <h3>{w.room.own}</h3>
        <span className={most > OWN_MOST * 0.8 ? 'low' : undefined}>{w.room.of(bytes(most, lang), bytes(OWN_MOST, lang))}</span>
      </header>
      {all.map(({ id, mine }) => (
        <div key={id} className={id === one.id ? 'own me' : 'own'}>
          <img src={faceOf(id)} alt={NAMES[id - 1]} data-tip={NAMES[id - 1]} />
          <dl className="tree">
            {Object.keys(mine)
              .sort()
              .map((key) => (
                <Branch key={key} name={key} value={mine[key]} who={who} />
              ))}
          </dl>
        </div>
      ))}
    </section>
  );
}

/** One value of the state. What is inside it opens under it, and all of it goes on changing. */
const Branch = memo(
  function Branch({
    name,
    value,
    who,
    apart,
    deep = 0,
  }: {
    name: string;
    value: unknown;
    who: Seen['who'];
    apart?: readonly number[];
    deep?: number;
  }) {
    const w = useWords();
    const [open, setOpen] = useState(false);
    const row = useRef<HTMLDivElement>(null);
    const text = JSON.stringify(value) ?? 'null';
    const changed = useRef(0);
    useEffect(() => {
      const now = performance.now();
      const was = changed.current;
      changed.current = now;
      // What changes all the time would only flicker.
      if (was && now - was > 700 && !isCalm())
        row.current?.animate({ backgroundColor: ['var(--gold-tint)', 'transparent'] }, { duration: 900, easing: 'ease-out' });
    }, [text]);
    const inside = typeof value === 'object' && value !== null ? Object.entries(value) : null;
    const opens = !!inside?.length && text.length > 24;
    return (
      <>
        <div
          ref={row}
          className={opens ? 'leaf opens' : 'leaf'}
          style={{ paddingLeft: 4 + deep * 14 }}
          onClick={opens ? () => setOpen(!open) : undefined}
        >
          {opens ? (
            <button type="button" className="turner" aria-expanded={open} aria-label={name}>
              <Icon name="right" size={12} />
            </button>
          ) : (
            <i className="turner" />
          )}
          <dt>{who.has(name) ? <Face id={who.get(name)!} /> : name}</dt>
          <dd>{open ? <small>{Array.isArray(value) ? `${inside!.length}` : ''}</small> : <Json value={value} who={who} />}</dd>
          {apart ? (
            <span className="apart" data-tip={w.room.apart(apart.map((id) => NAMES[id - 1]).join(', '))}>
              <Icon name="warning" size={14} />
              {apart.map((id) => (
                <Face key={id} id={id} />
              ))}
            </span>
          ) : null}
        </div>
        {open && inside ? inside.map(([k, v]) => <Branch key={k} name={k} value={v} who={who} deep={deep + 1} />) : null}
      </>
    );
  },
  (a, b) =>
    a.name === b.name &&
    a.deep === b.deep &&
    a.who.size === b.who.size &&
    String(a.apart) === String(b.apart) &&
    JSON.stringify(a.value) === JSON.stringify(b.value),
);

function Face({ id }: { id: number }) {
  return (
    <span className="face">
      <img src={faceOf(id)} alt="" />
      {NAMES[id - 1]}
    </span>
  );
}

const LONGEST = 220;
/** A value in one line, as a person reads it: no long fractions, and people by their names and not by their ids. */
function Json({ value, who }: { value: unknown; who: Seen['who'] }): ReactNode {
  return useMemo(() => {
    let left = LONGEST;
    const walk = (v: unknown, key: string | number): ReactNode => {
      if (left <= 0) return null;
      if (typeof v === 'string') {
        const id = who.get(v);
        if (id) return <Face key={key} id={id} />;
      }
      if (typeof v === 'object' && v !== null) {
        const list = Array.isArray(v);
        const all = Object.entries(v);
        return (
          <span key={key}>
            {list ? '[' : '{'}
            {all.map(([k, x], i) =>
              left > 0 ? (
                <span key={k}>
                  {i ? ', ' : list ? '' : ' '}
                  {list ? null : <i>{who.has(k) ? <Face id={who.get(k)!} /> : k}: </i>}
                  {walk(x, k)}
                </span>
              ) : null,
            )}
            {left > 0 ? (list ? ']' : all.length ? ' }' : '}') : '…'}
          </span>
        );
      }
      const text = typeof v === 'number' && !Number.isInteger(v) ? String(Math.round(v * 100) / 100) : (JSON.stringify(v) ?? 'null');
      left -= text.length;
      return text.length > LONGEST ? `${text.slice(0, LONGEST)}…` : text;
    };
    return walk(value, 'all');
  }, [value, who]);
}

const SHOWN = 60;
/** What the games said to each other with `room.send`, the last first. */
function Said() {
  const w = useWords();
  const lang = use(ui, (u) => u.lang);
  const { rows } = use(table.words, (r) => r);
  if (!rows.length) return null;
  return (
    <section>
      <header>
        <h3>{w.room.messages}</h3>
        <button type="button" className="tool only" aria-label={w.console.clear} data-tip={w.console.clear} onClick={() => table.clearWords()}>
          <Icon name="trash" size={16} />
        </button>
      </header>
      <ol className="words">
        {rows
          .slice(-SHOWN)
          .reverse()
          .map((r) => (
            <Line key={r.n} word={r} size={bytes(r.text.length, lang)} everybody={w.room.toAll} />
          ))}
      </ol>
    </section>
  );
}
const Line = memo(function Line({ word: { from, to, fast, text }, size, everybody }: { word: Word; size: string; everybody: string }) {
  return (
    <li className={text.length > MESSAGE_MOST ? 'over' : undefined}>
      <img src={faceOf(from)} alt={NAMES[from - 1]} data-tip={`${NAMES[from - 1]} › ${to ? to.map((id) => NAMES[id - 1]).join(', ') : everybody}`} />
      {to ? (
        <span className="to">
          <Icon name="right" size={11} />
          {to.map((id) => (
            <img key={id} src={faceOf(id)} alt={NAMES[id - 1]} />
          ))}
        </span>
      ) : null}
      <code>{text.slice(0, 400)}</code>
      <small>
        {fast ? <Icon name="flash" size={11} /> : null}
        {size}
      </small>
    </li>
  );
});

function Together() {
  const w = useWords();
  const { yes } = use(together, (t) => t);
  return (
    <section className="together">
      <label>
        <span>
          <strong>{w.room.together}</strong>
          {w.room.togetherMore}
        </span>
        <input type="checkbox" role="switch" checked={yes} onChange={() => together.set({ yes: !yes })} />
      </label>
    </section>
  );
}
