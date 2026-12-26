import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { WebPlay } from '@/data/web-games/model';
import { stage } from '../stages/index.ts';
import { use } from '../store.ts';
import { ui } from '../ui.ts';
import { phones } from './all.ts';
import { arrange } from './arrange.ts';
import { screenOf } from './devices.ts';
import { BODY, PhoneView, Tag } from './phone-view.tsx';
import type { Phone } from './phone.ts';
import { Rope, type Knot } from './rope.tsx';

/** Between phones, under each row (the thread and the names), and between the rows. */
export const AROUND = { gap: 34, under: 50, between: 16 };
/** From the foot of a phone to the thread, and from there to the name. */
const THREAD_AT = 13;
const NAME_AT = 24;

/** Heard again when any of them is turned or changed for another. */
function useScreens(list: readonly Phone[]) {
  const [, again] = useState(0);
  useEffect(() => {
    const ends = list.map((p) => {
      let was = JSON.stringify([p.set.get().device, p.set.get().turned]);
      return p.set.hear(() => {
        const now = JSON.stringify([p.set.get().device, p.set.get().turned]);
        if (now === was) return;
        was = now;
        again((n) => n + 1);
      });
    });
    return () => ends.forEach((end) => end());
  }, [list]);
  return list.map((p) => screenOf(p.set.get().device, p.set.get().turned));
}

/** All the phones on the table, as large as they can be, and the thread between those that play together. */
export function Stage() {
  const { list } = use(phones, (p) => p);
  const picked = use(ui, (u) => u.picked);
  const sharp = use(ui, (u) => u.sharp);
  const box = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState<{ w: number; h: number } | null>(null);
  const screens = useScreens(list);

  useLayoutEffect(() => {
    const at = box.current!;
    const measure = () => setRoom({ w: at.clientWidth, h: at.clientHeight });
    const look = new ResizeObserver(measure);
    look.observe(at);
    measure();
    return () => look.disconnect();
  }, []);

  const sizes = screens.map((s) => ({ w: s.w + BODY * 2, h: s.h + BODY * 2 }));
  const key = JSON.stringify([sizes, room]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the key says everything that matters of both
  const arranged = useMemo(() => (room ? arrange(sizes, room, AROUND) : null), [key]);

  const { ties } = stage();
  const { seated, decides } = use(ties.now, (t) => t);
  const knots = useMemo((): Knot[] => {
    if (!arranged) return [];
    return list.flatMap((p, i) => {
      const at = arranged.places[i];
      const how = seated.get(p.id);
      if (!how || !at) return [];
      return [{ id: p.id, x: Math.round(at.x + at.w / 2), y: Math.round(at.y + at.h + THREAD_AT), row: at.row, how, decides: decides.has(p.id) }];
    });
  }, [arranged, list, seated, decides]);
  const right = arranged ? Math.min(room!.w - 6, Math.max(...arranged.places.map((p) => p.x + p.w)) + 20) : 0;

  // Whoever is sent something can open it, as from a chat.
  const sent = useCallback((from: Phone, play: WebPlay) => {
    for (const p of phones.get().list) if (p !== from) p.gets({ from: from.name, play });
  }, []);
  // Real dots cost as much here as on a phone, and here there may be eight.
  const dots = !sharp ? 1 : list.length <= 2 ? 3 : list.length <= 4 ? 2 : 1;
  return (
    <div ref={box} className="stage" onClick={(e) => e.target === e.currentTarget && ui.set({ picked: null })}>
      {arranged ? (
        <>
          <Rope knots={knots} right={right} delay={ties.delay} heard={ties.hearWords} />
          {list.map((p, i) => {
            const at = arranged.places[i];
            const inner = { ...at, x: at.x + BODY * arranged.scale, y: at.y + BODY * arranged.scale };
            return (
              <div key={p.id} className="stand">
                <PhoneView phone={p} place={inner} scale={arranged.scale} dots={dots} picked={picked === p.id} onSent={sent} />
                <Tag
                  phone={p}
                  x={at.x + at.w / 2}
                  y={at.y + at.h + NAME_AT}
                  wide={at.w + AROUND.gap - 6}
                  decides={decides.has(p.id) && list.length > 1}
                  small={at.w < 150}
                />
              </div>
            );
          })}
        </>
      ) : null}
    </div>
  );
}
