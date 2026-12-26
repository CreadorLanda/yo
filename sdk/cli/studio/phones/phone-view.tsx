import { memo, useEffect, useRef, useState, type CSSProperties } from 'react';
import type { WebPlay } from '@/data/web-games/model';
import { stage } from '../stages/index.ts';
import { use } from '../store.ts';
import { isDark, ui } from '../ui.ts';
import { useWords } from '../words/index.ts';
import { dressOf, useLook } from './app-parts.tsx';
import type { Place } from './arrange.ts';
import { screenOf } from './devices.ts';
import { colourOf, faceOf } from './people.ts';
import type { Phone } from './phone.ts';

/** Around the screen, in the points of the phone. */
export const BODY = 7;

export const PhoneView = memo(function PhoneView({
  phone,
  place,
  scale,
  dots,
  picked,
  onSent,
}: {
  phone: Phone;
  place: Place;
  scale: number;
  dots: number;
  picked: boolean;
  onSent: (from: Phone, play: WebPlay) => void;
}) {
  const { device, turned } = use(phone.set, (s) => s);
  const look = useLook(phone);
  const screen = screenOf(device, turned);
  const { Inside } = stage();
  // As many dots as the real screen has, whatever this one has: a game draws as much, and as sharp.
  const zoom = Math.max(1, Math.min(screen.dots, dots) / devicePixelRatio);
  return (
    <div
      className={picked ? 'phone picked' : 'phone'}
      data-phone={phone.id}
      style={
        {
          width: screen.w,
          height: screen.h,
          transform: `translate(${place.x}px, ${place.y}px) scale(${scale})`,
          '--scale': scale,
          '--corner': `${screen.corner}px`,
          '--zoom': zoom,
          '--w': `${screen.w}px`,
          '--h': `${screen.h}px`,
          ...dressOf(look),
        } as CSSProperties
      }
    >
      <div className="phone-body" style={{ inset: -BODY }}>
        <div className="phone-screen" style={{ inset: BODY, colorScheme: look.dark ? 'dark' : 'light' }}>
          <Inside phone={phone} look={look} onSent={onSent} />
          {screen.camera ? (
            <i className="camera" style={{ left: screen.camera.x, top: screen.camera.y, width: screen.camera.w, height: screen.camera.h }} />
          ) : null}
          {device === 'iphone' ? <i className="home-line" /> : null}
        </div>
      </div>
    </div>
  );
});

/** The place where a phone puts its page, for as long as this is on the screen. */
export function useMount(phone: Phone, open: boolean, also?: (at: HTMLElement) => () => void): React.RefObject<HTMLDivElement | null> {
  const page = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const at = page.current!;
    phone.mount(at);
    const end = also?.(at);
    return () => {
      end?.();
      phone.mount(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `also` is written where it is used, and is the same each time
  }, [phone, open]);
  return page;
}

/** How many seconds are left until then, counted down while it is on the screen. */
function useLeft(until: number | null): number {
  const [, again] = useState(0);
  useEffect(() => {
    if (until === null) return;
    const clock = setInterval(() => again((n) => n + 1), 250);
    return () => clearInterval(clock);
  }, [until]);
  return until === null ? 0 : Math.max(1, Math.ceil((until - Date.now()) / 1000));
}

/** Who holds a phone and how they are, under it. Touching it picks the phone. */
export const Tag = memo(function Tag({
  phone,
  x,
  y,
  wide,
  decides,
  small,
}: {
  phone: Phone;
  x: number;
  y: number;
  wide: number;
  decides: boolean;
  small: boolean;
}) {
  const w = useWords();
  const picked = use(ui, (u) => u.picked === phone.id);
  const dark = use(ui, isDark);
  const { net } = use(phone.set, (s) => s);
  const { open, call, fallen, watches } = use(phone.now, (n) => n);
  const left = useLeft(fallen);
  const { Says } = stage();
  const how = !open ? w.left : fallen ? w.falls(left) : net === 'none' ? w.offline : call ? w.inCall : watches ? w.watches : decides ? w.host : '';
  return (
    <button
      type="button"
      className={picked ? 'tag picked' : 'tag'}
      aria-pressed={picked}
      data-tip={picked ? w.everyone : w.only(phone.name)}
      data-keys={String(phone.id)}
      style={{ transform: `translate(${x}px, ${y}px) translateX(-50%)`, maxWidth: wide }}
      onClick={() => ui.set({ picked: picked ? null : phone.id })}
    >
      <img src={faceOf(phone.id)} alt="" style={{ outlineColor: colourOf(phone.id, dark) }} />
      <strong>{phone.name}</strong>
      {(how || Says) && !small ? <span>{how || (Says ? <Says phone={phone} /> : null)}</span> : null}
    </button>
  );
});
