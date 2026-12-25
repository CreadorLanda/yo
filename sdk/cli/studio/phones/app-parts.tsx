import { useMemo, type CSSProperties } from 'react';
import { PlayColors } from '@/constants/theme';
import { COVER_SHAPE, coverFor, type Line, type WebPlay } from '@/data/web-games/model';
import type { Manifest } from '../../src/types.ts';
import { host } from '../host.ts';
import { Icon } from '../icon.tsx';
import { use } from '../store.ts';
import { BrokenThread, PLAIN_LINE, Thread } from '../thread.tsx';
import { wordsOf } from '../words/index.ts';
import type { Phone } from './phone.ts';
import { lookOf, type Look } from './themes.ts';

/**
 * What the app draws around a game: its strip, the picture while it opens, what
 * went wrong, a call, what the game asks to send. The same places, sizes and
 * colours as in mobile/components/web-games and components/play, since a game
 * has to live with them.
 */

export const nameOf = (m: Manifest | null, other = ''): string => (typeof m?.name === 'string' && m.name.trim() ? m.name.slice(0, 40) : other);
export const lineOf = (m: Manifest | null): Line => {
  const line = m?.line;
  const isPoint = (at: unknown) => Array.isArray(at) && at.length === 2 && at.every((v) => typeof v === 'number' && v >= 0 && v <= 1000);
  return Array.isArray(line) && line.length > 1 && line.length <= 64 && line.every(isPoint) ? (line as unknown as Line) : PLAIN_LINE;
};

/** The colours of a theme, for a style sheet. */
export const dressOf = (look: Look): CSSProperties =>
  Object.fromEntries(Object.entries(look.table).map(([k, v]) => [`--a-${k}`, String(v)])) as CSSProperties;

export function coverOf(m: Manifest | null, at: string, look: Look): string | null {
  if (typeof m?.cover !== 'string') return null;
  return coverFor({ url: at, cover: m.cover }, look.colors.primary, look.dark);
}
/** Where the pictures of the last package are, for this page to show. */
export const useFiles = (): string => use(host, (h) => (h.round ? `http://127.0.0.1:${h.pages}${h.round.folder}` : ''));

/** All of the cover, filling the screen from the middle, with the thread over it. */
export function Cover({ look, w, h, state }: { look: Look; w: number; h: number; state: 'opens' | 'broke' | 'gone' }) {
  const manifest = use(host, (it) => it.manifest);
  const files = useFiles();
  const wide = Math.max(w, h * COVER_SHAPE);
  const tall = wide / COVER_SHAPE;
  const line = useMemo(() => lineOf(manifest), [manifest]);
  const src = coverOf(manifest, files, look);
  return (
    <div className={`cover ${state}`} aria-hidden>
      <div className="cover-whole" style={{ width: wide, height: tall, left: (w - wide) / 2, top: (h - tall) / 2 }}>
        {src ? <img src={src} alt="" draggable={false} onError={(e) => (e.currentTarget.style.visibility = 'hidden')} /> : null}
        {state === 'broke' ? <BrokenThread line={line} w={wide} h={tall} /> : <Thread line={line} w={wide} h={tall} runs={state === 'opens'} />}
      </div>
    </div>
  );
}

export function Strip({ name, height, side, onOut }: { name: string; height: number; side: number; onOut: () => void }) {
  return (
    <div className="strip" style={{ height, paddingInline: 12 + side }}>
      <button type="button" className="pill out" onClick={onOut} tabIndex={-1}>
        <Icon name="down" size={20} />
        <span>{name}</span>
      </button>
      <span className="pill dots">
        <Icon name="more" size={20} />
      </span>
    </div>
  );
}

function Button({ children, main, onClick }: { children: string; main?: boolean; onClick: () => void }) {
  return (
    <button type="button" className={main ? 'a-button main' : 'a-button'} onClick={onClick} tabIndex={-1}>
      {children}
    </button>
  );
}

export function TroubleCard({ phone, name, bottom }: { phone: Phone; name: string; bottom: number }) {
  const { trouble } = use(phone.now, (n) => n);
  const { app } = wordsOf(use(phone.set, (s) => s.lang));
  if (!trouble) return null;
  return (
    <div className="a-card trouble" style={{ bottom: bottom + 12 }} role="alert">
      <h2>{app.broke}</h2>
      <p>{app[trouble](name)}</p>
      <Button main onClick={() => phone.again()}>
        {app.again}
      </Button>
      <Button onClick={() => phone.leave()}>{app.back}</Button>
    </div>
  );
}

/** A piece of the cover with a play drawn over it: the card of a game in a chat (components/web-games/card.tsx). */
export function PlayCard({ look, play, w, label, onOpen }: { look: Look; play?: WebPlay; w: number; label?: string; onOpen?: () => void }) {
  const manifest = use(host, (it) => it.manifest);
  const files = useFiles();
  const tall = w / COVER_SHAPE;
  const own = useMemo(() => lineOf(manifest), [manifest]);
  const src = coverOf(manifest, files, look);
  const name = nameOf(manifest);
  const about = (manifest?.about as { pt?: string; en?: string } | undefined) ?? {};
  const did = play ? [play.title === name ? '' : play.title, play.text].filter(Boolean).join(' · ') : '';
  const { lang } = document.documentElement;
  const words = did || about[lang === 'en' ? 'en' : 'pt'] || '';
  return (
    <div className="a-play" style={{ width: w }} onClick={onOpen}>
      <div className="a-play-picture" style={{ height: w }}>
        <div style={{ position: 'absolute', left: 0, top: -tall * 0.36, width: w, height: tall }}>
          {src ? <img src={src} alt="" draggable={false} onError={(e) => (e.currentTarget.style.visibility = 'hidden')} /> : null}
          <Thread line={play?.line ?? own} w={w} h={tall} draws={!!play} />
        </div>
      </div>
      <div className="a-play-words">
        <div>
          <strong>{name}</strong>
          {words ? <span>{words}</span> : null}
        </div>
        {label ? <b>{label}</b> : null}
      </div>
    </div>
  );
}

/** The sheet that shows what would be sent. Only the person sends it. */
export function SendSheet({ phone, look, bottom, onSent }: { phone: Phone; look: Look; bottom: number; onSent: (play: WebPlay) => void }) {
  const asked = use(phone.now, (n) => n.asked);
  const { app } = wordsOf(use(phone.set, (s) => s.lang));
  const { h } = phone.screen;
  if (!asked) return null;
  const answer = (yes: boolean) => {
    const play = phone.answer(yes);
    if (play) onSent(play);
  };
  return (
    <div className="a-shade" onClick={(e) => e.target === e.currentTarget && answer(false)}>
      <div className="a-sheet" style={{ paddingBottom: bottom + 24 }}>
        <i className="a-grabber" />
        <h2>{app.sendTo}</h2>
        <PlayCard look={look} play={asked.play} w={Math.round(Math.min(236, h * 0.3))} />
        <Button main onClick={() => answer(true)}>
          {app.send}
        </Button>
        <Button onClick={() => answer(false)}>{app.notNow}</Button>
      </div>
    </div>
  );
}

/** Somebody sent a play to the chat. */
export function Got({ phone, look, top }: { phone: Phone; look: Look; top: number }) {
  const got = use(phone.now, (n) => n.got);
  const { app } = wordsOf(use(phone.set, (s) => s.lang));
  if (!got) return null;
  const { from, play } = got;
  return (
    <button
      type="button"
      className="a-card got"
      style={{ top: Math.max(8, top) }}
      tabIndex={-1}
      onClick={() => {
        phone.now.set({ got: null });
        phone.enter({ from, data: play.data });
      }}
    >
      <PlayCard look={look} play={play} w={54} />
      <p>
        <strong>{app.sent(from)}</strong>
        {[play.title, play.text].filter(Boolean).join(', ')}
      </p>
      <b>{app.yourTurn}</b>
    </button>
  );
}

/** Somebody calls: a banner while it rings, and the call over everything once it is answered. */
export function Call({ phone, top }: { phone: Phone; top: number }) {
  const call = use(phone.now, (n) => n.call);
  const { app } = wordsOf(use(phone.set, (s) => s.lang));
  if (!call) return null;
  const face = (
    <span className="a-face" style={{ background: PlayColors.gold, color: PlayColors.goldInk }}>
      {app.mum[0]}
    </span>
  );
  if (call === 'on')
    return (
      <div className="a-call">
        {face}
        <h2>{app.mum}</h2>
        <button type="button" className="round no" onClick={() => phone.hangUp()} aria-label={app.hangUp} tabIndex={-1}>
          <Icon name="hangUp" size={26} />
        </button>
      </div>
    );
  return (
    <div className="a-card ringing" style={{ top: Math.max(8, top) }}>
      {face}
      <p>
        <strong>{app.mum}</strong>
        {app.rings}
      </p>
      <button type="button" className="round no" onClick={() => phone.hangUp()} aria-label={app.decline} tabIndex={-1}>
        <Icon name="hangUp" size={20} />
      </button>
      <button type="button" className="round yes" onClick={() => phone.pickUp()} aria-label={app.answer} tabIndex={-1}>
        <Icon name="hangUp" size={20} />
      </button>
    </div>
  );
}

export const useLook = (phone: Phone): Look => use(phone.set, (s) => lookOf(s.theme, s.dark));
