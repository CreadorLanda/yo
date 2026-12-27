import { useMemo, type CSSProperties } from 'react';
import { PlayColors } from '@/constants/theme';
import { threadOf } from '@/data/creations/thread';
import { COVER_SHAPE, coverFor, type Line, type WebPlay } from '@/data/web-games/model';
import type { Lang, Manifest } from '../../src/types.ts';
import { host } from '../host.ts';
import { Icon } from '../icon.tsx';
import { use } from '../store.ts';
import { BrokenThread, Thread } from '../thread.tsx';
import { wordsOf } from '../words/index.ts';
import { guestOf, invite, phones } from './all.ts';
import { faceOf, NAMES } from './people.ts';
import { table, type GamePhone } from './game-phone.ts';
import type { Phone } from './phone.ts';
import type { Seat } from './table.ts';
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
  return Array.isArray(line) && line.length > 1 && line.length <= 64 && line.every(isPoint)
    ? (line as unknown as Line)
    : threadOf(typeof m?.id === 'string' ? m.id : 'game');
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

const FACES = 3;
/** Who is at the table with this phone, itself last: who plays, who watches, who fell. */
export function useCompany(phone: Phone): readonly { id: number; how: Seat }[] {
  const { seated } = use(table.now, (t) => t);
  return useMemo(() => {
    const all = [...seated].map(([id, how]) => ({ id, how }));
    return seated.has(phone.id) ? [...all.filter((p) => p.id !== phone.id), ...all.filter((p) => p.id === phone.id)] : [];
  }, [seated, phone]);
}
function Faces({ of, most = FACES }: { of: readonly { id: number; how: Seat }[]; most?: number }) {
  return (
    <span className="a-faces">
      {of.slice(0, most).map(({ id, how }) => (
        <img key={id} src={faceOf(id)} alt="" className={how} />
      ))}
      {of.length > most ? <b>{`+${of.length - most}`}</b> : null}
    </span>
  );
}

export function Strip({ phone, name, height, side, onOut }: { phone: Phone; name: string; height: number; side: number; onOut: () => void }) {
  const company = useCompany(phone);
  return (
    <div className="strip" style={{ height, paddingInline: 12 + side }}>
      <button type="button" className="pill out" onClick={onOut} tabIndex={-1}>
        <Icon name="down" size={20} />
        <span>{name}</span>
      </button>
      <span className="pill dots">
        {company.length > 1 ? <Faces of={company} /> : null}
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
export function PlayCard({
  look,
  play,
  w,
  label,
  words: said,
  lang = 'pt',
}: {
  look: Look;
  play?: WebPlay;
  w: number;
  label?: string;
  words?: string;
  lang?: Lang;
}) {
  const manifest = use(host, (it) => it.manifest);
  const files = useFiles();
  const tall = w / COVER_SHAPE;
  const own = useMemo(() => lineOf(manifest), [manifest]);
  const src = coverOf(manifest, files, look);
  const name = nameOf(manifest);
  const about = (manifest?.about as { pt?: string; en?: string } | undefined) ?? {};
  const did = play ? [play.title === name ? '' : play.title, play.text].filter(Boolean).join(' · ') : '';
  const words = said ?? (did || about[lang] || '');
  return (
    <div className="a-play" style={{ width: w }}>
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

/** "Yara", "Yara e Zola", "Yara, Zola e mais 2". */
export function namesOf(ids: readonly number[], { and, more }: { and: string; more: (n: number) => string }): string {
  const names = ids.map((id) => NAMES[id - 1]);
  if (names.length > 3) return `${names.slice(0, 2).join(', ')} ${and} ${more(names.length - 2)}`;
  return names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} ${and} ${names.at(-1)}`;
}

/** What the game asks and only the person can say yes to. Nothing is sent, and nobody comes in, by itself. */
export function AskSheet({ phone, look, bottom, onSent }: { phone: Phone; look: Look; bottom: number; onSent: (play: WebPlay) => void }) {
  const asked = use(phone.now, (n) => n.asked);
  const { app } = wordsOf(use(phone.set, (s) => s.lang));
  const { seated } = use(table.now, (t) => t);
  const { list } = use(phones, (p) => p);
  const { h } = phone.screen;
  if (!asked) return null;
  const guest = asked.what === 'invite' ? guestOf(phone, list) : null;
  const answer = (yes: boolean) => {
    const play = phone.answer(yes);
    if (play) onSent(play);
    if (yes && asked.what === 'invite') invite(phone);
  };
  const there = [...seated.keys()];
  const words = {
    share: [app.sendTo, app.send],
    join: [app.playWith, there.length ? app.comeIn : app.openTable],
    invite: [app.inviteTo, app.invite],
  }[asked.what];
  return (
    <div className="a-shade" onClick={(e) => e.target === e.currentTarget && answer(false)}>
      <div className="a-sheet" style={{ paddingBottom: bottom + 24 }}>
        <i className="a-grabber" />
        <h2>{words[0]}</h2>
        {asked.what === 'share' ? <PlayCard look={look} play={asked.play} w={Math.round(Math.min(236, h * 0.3))} /> : null}
        {asked.what === 'join' ? (
          <div className="a-who">
            {there.length ? <Faces of={[...seated].map(([id, how]) => ({ id, how }))} most={5} /> : null}
            <p>{there.length ? app.areThere(namesOf(there, app), there.length) : app.nobodyThere}</p>
          </div>
        ) : null}
        {asked.what === 'invite' ? (
          <div className="a-who">
            {guest ? <Faces of={[{ id: guest, how: 'sits' }]} /> : null}
            <p>{guest ? NAMES[guest - 1] : app.allThere}</p>
          </div>
        ) : null}
        {asked.what !== 'invite' || guest ? (
          <Button main onClick={() => answer(true)}>
            {words[1]}
          </Button>
        ) : null}
        <Button onClick={() => answer(false)}>{app.notNow}</Button>
      </div>
    </div>
  );
}

/** Somebody sent a play to the chat, or opened a table there. */
export function Arrived({ phone, look, top }: { phone: Phone; look: Look; top: number }) {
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
      onClick={() => phone.enter(play ? { from, data: play.data } : { from, room: true })}
    >
      <PlayCard look={look} play={play} w={54} />
      <p>
        <strong>{play ? app.sent(from) : app.opened(from)}</strong>
        {play ? [play.title, play.text].filter(Boolean).join(', ') : app.canSit}
      </p>
      <b>{play ? app.yourTurn : app.comeIn}</b>
    </button>
  );
}

/** Somebody calls: a banner while it rings, and the call over everything once it is answered. */
export function Call({ phone, top }: { phone: GamePhone; top: number }) {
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
