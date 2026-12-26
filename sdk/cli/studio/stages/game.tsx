import { asksFor, seatsOf } from '../game.ts';
import { host } from '../host.ts';
import { Icon } from '../icon.tsx';
import { isCalm } from '../look.ts';
import { Check } from '../panel/check.tsx';
import { Console } from '../panel/console.tsx';
import { Frames } from '../panel/frames.tsx';
import { Kept } from '../panel/kept.tsx';
import { Page } from '../panel/page.tsx';
import { Room } from '../panel/room.tsx';
import { Arrived, AskSheet, Call, Cover, nameOf, namesOf, PlayCard, Strip, TroubleCard, useLook } from '../phones/app-parts.tsx';
import { GamePhone, table } from '../phones/game-phone.ts';
import { useMount } from '../phones/phone-view.tsx';
import type { Phone } from '../phones/phone.ts';
import { use } from '../store.ts';
import { wordsOf } from '../words/index.ts';
import type { Stage } from './stage.ts';

/** What a phone in a hand does when a game asks it to, for a phone that has no hand. */
const SHAKES = {
  light: [0, 1.5, 0],
  firm: [0, 3, -2, 0],
  win: [0, 3, -3, 3, -2, 0],
};
const shakes = (at: HTMLElement) => {
  const shake = (e: Event) => {
    if (isCalm()) return;
    const by = SHAKES[(e as CustomEvent<keyof typeof SHAKES>).detail] ?? SHAKES.light;
    at.closest('.phone-body')?.animate({ transform: by.map((x) => `translateX(${x}px)`) }, { duration: 60 * by.length });
  };
  at.addEventListener('zwo:haptic', shake);
  return () => at.removeEventListener('zwo:haptic', shake);
};

/** A game with the app around it: its strip, the picture while it opens, and the sheets that only the person answers. */
const Inside: Stage['Inside'] = ({ phone, look, onSent }) => {
  const it = phone as GamePhone;
  const { open, painted, trouble } = use(it.now, (n) => n);
  use(it.set, (s) => s.device + s.turned);
  const { screen } = it;
  const manifest = use(host, (h) => h.manifest);
  const name = nameOf(
    manifest,
    use(host, (h) => h.project.name),
  );
  const page = useMount(it, open, shakes);
  const [, right, bottom, left] = screen.safe;
  const shown = painted && !trouble;
  return (
    <>
      {open ? (
        <>
          <div ref={page} className="game" />
          <div className={shown ? 'over away' : 'over'}>
            <Cover look={look} w={screen.w} h={screen.h} state={trouble ? 'broke' : shown ? 'gone' : 'opens'} />
          </div>
          <Strip phone={it} name={name} height={screen.strip} side={Math.max(left, right)} onOut={() => it.leave()} />
          <TroubleCard phone={it} name={name} bottom={bottom} />
          <AskSheet phone={it} look={look} bottom={bottom} onSent={(play) => onSent(it, play)} />
        </>
      ) : (
        <Chat phone={it} top={screen.safe[0]} bottom={bottom} />
      )}
      <Arrived phone={it} look={look} top={screen.safe[0]} />
      <Call phone={it} top={screen.safe[0]} />
    </>
  );
};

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
          <PlayCard
            look={look}
            w={Math.min(236, w * 0.62)}
            label={there.length ? app.comeIn : app.play}
            words={there.length ? app.areThere(namesOf(there, app), there.length) : undefined}
            lang={lang}
          />
        </button>
      </div>
    </div>
  );
}

export const game: Stage = {
  phone: (...given) => new GamePhone(...given),
  Inside,
  ties: table,
  tabs: [
    { id: 'console', name: (w) => w.tabs.console, icon: 'console', Inside: Console },
    { id: 'frames', name: (w) => w.tabs.frames, icon: 'speed', Inside: Frames },
    { id: 'room', name: (w) => w.tabs.room, icon: 'people', Inside: Room },
    { id: 'kept', name: (w) => w.tabs.kept, icon: 'kept', Inside: Kept },
    { id: 'page', name: (w) => w.tabs.page, icon: 'image', Inside: Page },
    { id: 'check', name: (w) => w.tabs.check, icon: 'shield', Inside: Check },
  ],
  // Two are enough to see that they play together.
  first: () => (seatsOf() > 1 ? 2 : 1),
  get can() {
    const all = ['theme', 'net', 'slow', 'sound', 'ring', 'leave', 'reload'] as const;
    return asksFor('rooms') ? ([...all, 'fall', 'watch'] as const) : all;
  },
};
