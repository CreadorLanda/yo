import { memo, useEffect, useRef, useState, type CSSProperties } from 'react';
import type { WebPlay } from '@/data/web-games/model';
import { host } from '../host.ts';
import { Icon } from '../icon.tsx';
import { isCalm } from '../look.ts';
import { use } from '../store.ts';
import { isDark, ui } from '../ui.ts';
import { useWords, wordsOf } from '../words/index.ts';
import { Arrived, AskSheet, Call, Cover, dressOf, nameOf, namesOf, PlayCard, Strip, TroubleCard, useLook } from './app-parts.tsx';
import type { Place } from './arrange.ts';
import { screenOf } from './devices.ts';
import { colourOf, faceOf } from './people.ts';
import { table, type Phone } from './phone.ts';

/** Around the screen, in the points of the phone. */
export const BODY = 7;

/** What a phone in a hand does when a game asks it to, for a phone that has no hand. */
const SHAKES = {
  light: [0, 1.5, 0],
  firm: [0, 3, -2, 0],
  win: [0, 3, -3, 3, -2, 0],
};

export const PhoneView = memo(function PhoneView({ phone, place, scale, dots, picked, onSent }: { phone: Phone; place: Place; scale: number; dots: number; picked: boolean; onSent: (from: Phone, play: WebPlay) => void }) {
  const { device, turned } = use(phone.set, (s) => s);
  const now = use(phone.now, (n) => n);
  const look = useLook(phone);
  const screen = screenOf(device, turned);
  const manifest = use(host, (h) => h.manifest);
  const name = nameOf(manifest, use(host, (h) => h.project.name));
  const page = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!now.open) return;
    const at = page.current!;
    phone.mount(at);
    const shake = (e: Event) => {
      if (isCalm()) return;
      const by = SHAKES[(e as CustomEvent<keyof typeof SHAKES>).detail] ?? SHAKES.light;
      body.current?.animate({ transform: by.map((x) => `translateX(${x}px)`) }, { duration: 60 * by.length });
    };
    at.addEventListener('zwo:haptic', shake);
    return () => {
      at.removeEventListener('zwo:haptic', shake);
      phone.mount(null);
    };
  }, [phone, now.open]);

  // As many dots as the real screen has, whatever this one has: a game draws as much, and as sharp.
  const zoom = Math.max(1, Math.min(screen.dots, dots) / devicePixelRatio);
  const [, right, bottom, left] = screen.safe;
  const shown = now.painted && !now.trouble;
  return (
    <div
      className={picked ? 'phone picked' : 'phone'}
      data-phone={phone.id}
      style={{ width: screen.w, height: screen.h, transform: `translate(${place.x}px, ${place.y}px) scale(${scale})`, '--scale': scale, '--corner': `${screen.corner}px`, ...dressOf(look) } as CSSProperties}
    >
      <div ref={body} className="phone-body" style={{ inset: -BODY }}>
        <div className="phone-screen" style={{ inset: BODY, colorScheme: look.dark ? 'dark' : 'light' }}>
          {now.open ? (
            <>
              <div ref={page} className="game" style={{ '--zoom': zoom, '--w': `${screen.w}px`, '--h': `${screen.h}px` } as CSSProperties} />
              <div className={shown ? 'over away' : 'over'}>
                <Cover look={look} w={screen.w} h={screen.h} state={now.trouble ? 'broke' : shown ? 'gone' : 'opens'} />
              </div>
              <Strip phone={phone} name={name} height={screen.strip} side={Math.max(left, right)} onOut={() => phone.leave()} />
              <TroubleCard phone={phone} name={name} bottom={bottom} />
              <AskSheet phone={phone} look={look} bottom={bottom} onSent={(play) => onSent(phone, play)} />
            </>
          ) : (
            <Chat phone={phone} top={screen.safe[0]} bottom={bottom} />
          )}
          <Arrived phone={phone} look={look} top={screen.safe[0]} />
          <Call phone={phone} top={screen.safe[0]} />
          {screen.camera ? <i className="camera" style={{ left: screen.camera.x, top: screen.camera.y, width: screen.camera.w, height: screen.camera.h }} /> : null}
          {device === 'iphone' ? <i className="home-line" /> : null}
        </div>
      </div>
    </div>
  );
});

/** Where the person is when they leave the game: the chat it was opened from, with its card. */
function Chat({ phone, top, bottom }: { phone: Phone; top: number; bottom: number }) {
  const look = useLook(phone);
  const lang = use(phone.set, (s) => s.lang);
  const { app } = wordsOf(lang);
  const { w } = phone.screen;
  const { seated } = use(table.now, (t) => t);
  const there = [...seated.keys()];
  return (
    <div className="a-chat" style={{ paddingTop: top, paddingBottom: bottom, background: look.colors.background }}>
      <header>
        <Icon name="left" size={24} />
        <span className="a-face small" style={{ background: look.colors.primary, color: look.colors.onPrimary }}>
          B
        </span>
        <p>
          <strong>{app.chat}</strong>
          {app.chatPeople}
        </p>
      </header>
      <div className="a-thread">
        <button type="button" className="a-open" onClick={() => phone.enter(there.length ? { room: true } : null)} tabIndex={-1}>
          <PlayCard look={look} w={Math.min(236, w * 0.62)} label={there.length ? app.comeIn : app.play} words={there.length ? app.areThere(namesOf(there, app), there.length) : undefined} lang={lang} />
        </button>
      </div>
    </div>
  );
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
export const Tag = memo(function Tag({ phone, x, y, wide, decides, small }: { phone: Phone; x: number; y: number; wide: number; decides: boolean; small: boolean }) {
  const w = useWords();
  const picked = use(ui, (u) => u.picked === phone.id);
  const dark = use(ui, isDark);
  const { net } = use(phone.set, (s) => s);
  const { open, call, fallen, watches } = use(phone.now, (n) => n);
  const left = useLeft(fallen);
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
      {how && !small ? <span>{how}</span> : null}
    </button>
  );
});
