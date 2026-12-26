import { memo, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import type { Group, Piece } from '../../../world/src/piece.ts';
import { START } from '../../src/world/doc.ts';
import { find, GROUPS } from '../../src/world/shelf.ts';
import { Icon } from '../icon.tsx';
import { use } from '../store.ts';
import type { Hand } from './hand.ts';
import { pictureOf, pictures, wantAll } from './pictures.ts';
import { allPieces, now, ownModels, say, work } from './work.ts';
import { useWorldWords } from './words.ts';

type Tab = Group | 'mine';

/** Every piece there is, to be taken and put in the world. */
export function Shelf({ hand }: { hand: React.RefObject<Hand | null> }) {
  const w = useWorldWords();
  const [said, setSaid] = useState('');
  const looked = useDeferredValue(said);
  const [tab, setTab] = useState<Tab>('play');
  const own = use(ownModels, (m) => m.n);
  const box = useRef<HTMLDivElement>(null);
  const pieces = allPieces();
  const all = useMemo(() => {
    void own;
    const mine = Object.values(pieces).filter((p) => p.model);
    if (looked.trim()) return find(pieces, looked);
    return tab === 'mine' ? mine : Object.values(pieces).filter((p) => p.group === tab && !p.model);
  }, [pieces, looked, tab, own]);
  const mine = Object.values(pieces).some((p) => p.model);
  useEffect(() => wantAll(Object.values(allPieces())), []);
  useEffect(() => {
    box.current?.scrollTo({ top: 0 });
  }, [tab, looked]);
  const tabs = [...GROUPS.map((g) => ({ id: g.id as Tab, name: say(g.name) })), ...(mine ? [{ id: 'mine' as Tab, name: w.mine }] : [])];
  return (
    <>
      <label className="w-search">
        <Icon name="search" size={16} />
        <input
          type="search"
          data-w-search
          placeholder={w.searchMore}
          aria-label={w.search}
          value={said}
          onChange={(e) => setSaid(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              if (said) setSaid('');
              else e.currentTarget.blur();
              e.stopPropagation();
            }
            // The first one found is what was meant.
            if (e.key === 'Enter' && all[0]) {
              arm(all[0].id);
              e.currentTarget.blur();
            }
          }}
        />
      </label>
      {looked.trim() ? null : (
        <div className="w-groups" role="tablist" aria-label={w.modes.things}>
          {tabs.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
              {t.name}
            </button>
          ))}
        </div>
      )}
      <div className="w-pieces" ref={box}>
        {all.map((p) => (
          <Tile key={p.id} piece={p} name={say(p.name)} hand={hand} />
        ))}
        {!looked.trim() && tab === 'play' ? <StartTile /> : null}
        {all.length ? null : (
          <p className="w-none">
            <strong>{w.nothing(looked.trim())}</strong>
            {w.nothingMore}
          </p>
        )}
      </div>
    </>
  );
}
const arm = (piece: string) => work.set(({ armed }) => ({ armed: armed === piece ? null : piece, mode: 'things' }));

const Tile = memo(function Tile({ piece, name, hand }: { piece: Piece; name: string; hand: React.RefObject<Hand | null> }) {
  const w = useWorldWords();
  use(pictures, (p) => p.n);
  const armed = use(work, (s) => s.armed === piece.id);
  const at = useRef<HTMLButtonElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const look = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { rootMargin: '120px' });
    look.observe(at.current!);
    return () => look.disconnect();
  }, []);
  const src = seen ? pictureOf(piece) : null;
  return (
    <button
      ref={at}
      type="button"
      className="w-tile"
      aria-pressed={armed}
      aria-label={w.put(name)}
      data-piece={piece.id}
      onPointerDown={(e) => e.button === 0 && hand.current?.pull(e, piece.id)}
      onClick={() => arm(piece.id)}
    >
      <span>{src ? <img src={src} alt="" draggable={false} /> : piece.model ? <Icon name="cube" size={26} /> : null}</span>
      {name}
    </button>
  );
});
/** Where people begin is put like a piece, and is none. */
function StartTile() {
  const w = useWorldWords();
  const add = () => {
    const { doc, view, space } = now();
    if (doc.starts.length >= 16) return;
    const c = view.canvas;
    const { from, way } = view.ray(c.clientWidth / 2, c.clientHeight / 2);
    const at = space.along(from.toArray(), way.toArray(), 300)?.at ?? [0, 0, 0];
    doc.step('start', () => {
      doc.set({ starts: [...doc.starts, { at: at.map((v) => Math.round(v * 100) / 100) as [number, number, number], turn: Math.round((view.eye.ahead + 360) % 360) }] }, 'start');
      doc.choose([START + (doc.starts.length - 1)]);
    });
  };
  return (
    <button type="button" className="w-tile" onClick={add} data-tip={w.startMore}>
      <span>
        <Icon name="person" size={26} />
      </span>
      {w.start}
    </button>
  );
}
