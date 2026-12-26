import { useCallback, useEffect, useRef, useState } from 'react';
import { bytes } from '../src/say.ts';
import type { WayStep } from '../src/types.ts';
import { showTab } from './actions.ts';
import { asksFor } from './game.ts';
import { ask, host } from './host.ts';
import { nameOf, useFiles } from './phones/app-parts.tsx';
import { use } from './store.ts';
import { ui } from './ui.ts';
import { Going, lang, Link, Progress, SignIn, stopAsking, useEscape, whyOf } from './ways.tsx';
import { useWords } from './words/index.ts';

type About = {
  release: string;
  next: string | null;
  was: { release: string; permissions: string[]; network: string[] } | null;
  why: string;
  testers: number;
  size: number;
};
type Sent = { release: string; state: string; way: WayStep[] };
type To = 'beta' | 'public';
const RELEASE = /^\d{1,4}(\.\d{1,4}){2}$/;

/** What will be sent, who will have it and what happens after: seen whole before anything leaves this computer. */
export function SendSheet() {
  const open = use(ui, (u) => u.sending);
  return open ? <Sheet /> : null;
}

function Sheet() {
  const w = useWords();
  const l = use(ui, (u) => u.lang);
  const { login, sending } = use(host, (h) => h);
  const [about, setAbout] = useState<About | null>(null);
  const [broke, setBroke] = useState<{ what: string; why?: string } | null>(null);
  const [going, setGoing] = useState(false);
  const [sent, setSent] = useState<Sent | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const before = useRef(document.activeElement as HTMLElement | null);
  const close = useCallback(() => {
    ui.set({ sending: false });
    before.current?.focus?.();
  }, []);
  const look = useCallback(() => {
    setBroke(null);
    ask<About>('about', { lang: lang() }).then(setAbout, (e: unknown) => setBroke(whyOf(e)));
  }, []);
  useEffect(() => {
    look();
    box.current?.focus();
    return stopAsking;
  }, [look]);
  const send = async (to: To, release: string, notes: string) => {
    setGoing(true);
    setBroke(null);
    try {
      setSent(await ask<Sent>('send', { channel: to, release, notes, lang: l }));
    } catch (e) {
      setBroke(whyOf(e));
    }
    setGoing(false);
  };
  // What is on its way goes on its way: only what was not sent yet can be let go of.
  const out = going ? undefined : close;
  useEscape(out);
  return (
    <div className="veil sheet-veil" onPointerDown={(e) => e.target === e.currentTarget && out?.()}>
      <div ref={box} className="card send" role="dialog" aria-modal aria-label={w.send} tabIndex={-1} onKeyDown={(e) => e.stopPropagation()}>
        {sent ? (
          <Done sent={sent} onClose={close} />
        ) : login ? (
          <SignIn />
        ) : going ? (
          <>
            <Made />
            <Progress sending={sending} />
          </>
        ) : about ? (
          <Before about={about} broke={broke} onSend={(...given) => void send(...given)} onClose={close} />
        ) : broke ? (
          <>
            <h2>{broke.what}</h2>
            {broke.why ? <p>{broke.why}</p> : null}
            <footer>
              <button type="button" className="tool line" onClick={close}>
                {w.close}
              </button>
              <button type="button" className="primary" onClick={look}>
                {w.ways.again}
              </button>
            </footer>
          </>
        ) : (
          <>
            <Made />
            <Going>{w.ways.reads}</Going>
          </>
        )}
      </div>
    </div>
  );
}

/** What it is, in the line that a list of the gallery gives it. */
function Made({ size }: { size?: number }) {
  const { manifest, project } = use(host, (h) => h);
  const l = use(ui, (u) => u.lang);
  const files = useFiles();
  const about = (manifest?.about as { pt?: string; en?: string } | undefined)?.[l];
  return (
    <header className="send-made">
      {typeof manifest?.icon === 'string' ? (
        <img src={files + manifest.icon} alt="" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />
      ) : (
        <i />
      )}
      <div>
        <h2>{nameOf(manifest, project.name)}</h2>
        <p>
          {about}
          {size ? <small>{bytes(size, l)}</small> : null}
        </p>
      </div>
    </header>
  );
}

function Before({
  about,
  broke,
  onSend,
  onClose,
}: {
  about: About;
  broke: { what: string; why?: string } | null;
  onSend: (to: To, release: string, notes: string) => void;
  onClose: () => void;
}) {
  const w = useWords();
  const l = use(ui, (u) => u.lang);
  const { findings, formats, manifest } = use(host, (h) => h);
  const [to, setTo] = useState<To>(about.was || about.testers ? 'public' : 'beta');
  const [release, setRelease] = useState(about.next ?? about.release);
  const [notes, setNotes] = useState('');
  const errors = findings?.filter((f) => f.level === 'error').length ?? 0;
  const looks = findings?.filter((f) => f.level === 'warning').length ?? 0;
  const can = (formats?.permissions ?? []).filter((p) => asksFor(p.name, manifest));
  const hosts = Array.isArray(manifest?.network) ? manifest.network.filter((h): h is string => typeof h === 'string') : [];
  const fine = RELEASE.test(release);
  const see = () => {
    onClose();
    showTab('check');
  };
  return (
    <>
      <Made size={about.size} />
      <ol className="way">
        <li className={errors ? 'broken' : 'done'}>
          <h3>{errors ? w.ways.wrong(errors) : w.ways.right}</h3>
          <p>
            {errors ? w.ways.wrongMore : looks ? w.ways.looksAt(looks) : w.check.cleanMore}
            {errors || looks ? (
              <button type="button" className="place" onClick={see}>
                {w.ways.see}
              </button>
            ) : null}
          </p>
        </li>
        <li className="done">
          <h3>{can.length || hosts.length ? w.ways.can : w.ways.cannot}</h3>
          <ul>
            {can.map((p) => (
              <li key={p.name}>
                {p.means[l]}
                {about.was && !about.was.permissions.includes(p.name) ? <em>{w.ways.fresh}</em> : null}
              </li>
            ))}
            {hosts.map((h) => (
              <li key={h}>
                {w.ways.talks(h)}
                {about.was && !about.was.network.includes(h) ? <em>{w.ways.fresh}</em> : null}
              </li>
            ))}
          </ul>
        </li>
        <li className={fine ? 'done' : 'broken'}>
          <h3>
            <label htmlFor="release">{w.ways.release}</label>
            <input
              id="release"
              className="release"
              value={release}
              spellCheck={false}
              inputMode="decimal"
              aria-invalid={!fine}
              onChange={(e) => setRelease(e.target.value.trim())}
            />
          </h3>
          <p>
            {fine
              ? about.next
                ? w.ways.raised(about.release)
                : about.was
                  ? w.ways.after(about.was.release)
                  : w.ways.firstRelease
              : w.ways.notRelease}
          </p>
        </li>
        <li className="now">
          <h3 id="to">{w.ways.to}</h3>
          <div className="to" role="radiogroup" aria-labelledby="to">
            {(['beta', 'public'] as const).map((it) => (
              <button key={it} type="button" role="radio" aria-checked={to === it} onClick={() => setTo(it)}>
                <strong>{it === 'beta' ? w.ways.testers : w.ways.gallery}</strong>
                <span>{it === 'beta' ? w.ways.testersMore(about.testers) : about.why}</span>
              </button>
            ))}
          </div>
          <textarea
            className="notes"
            rows={2}
            maxLength={1000}
            value={notes}
            placeholder={to === 'beta' ? w.ways.notesBeta : w.ways.notesPublic}
            aria-label={to === 'beta' ? w.ways.notesBeta : w.ways.notesPublic}
            onChange={(e) => setNotes(e.target.value)}
          />
        </li>
      </ol>
      {broke ? (
        <p className="broke" role="alert">
          <strong>{broke.what}</strong> {broke.why}
        </p>
      ) : null}
      <footer>
        <button type="button" className="tool line" onClick={onClose}>
          {w.cancel}
        </button>
        <button type="button" className="primary" disabled={!!errors || !fine} onClick={() => onSend(to, release, notes)}>
          {to === 'beta' ? w.ways.sendBeta : w.ways.sendPublic}
        </button>
      </footer>
    </>
  );
}

/** Where it is now, and where it goes from there. */
function Done({ sent, onClose }: { sent: Sent; onClose: () => void }) {
  const w = useWords();
  const [link, setLink] = useState<{ link: string; words: string } | null>(null);
  const [asking, setAsking] = useState(false);
  const [broke, setBroke] = useState('');
  const invite = () => {
    setAsking(true);
    ask<{ link: string; words: string }>('invite', { lang: lang() })
      .then(setLink, (e: unknown) => setBroke(whyOf(e).what))
      .finally(() => setAsking(false));
  };
  const testing = sent.state === 'testing';
  return (
    <>
      <Made />
      <ol className="way sent">
        {sent.way.map((s) => (
          <li key={s.name} className={s.state}>
            <h3>{s.name}</h3>
          </li>
        ))}
      </ol>
      {testing ? link ? <p>{link.words}</p> : <p>{w.ways.inviteMore}</p> : <p>{sent.state === 'public' ? w.ways.isPublic : w.ways.isReviewed}</p>}
      {link ? <Link to={link.link} /> : null}
      {broke ? <p className="broke">{broke}</p> : null}
      <footer>
        {testing && !link ? (
          <button type="button" className="tool line" disabled={asking} onClick={invite}>
            {w.ways.invite}
          </button>
        ) : null}
        <button type="button" className="primary" onClick={onClose}>
          {w.close}
        </button>
      </footer>
    </>
  );
}
