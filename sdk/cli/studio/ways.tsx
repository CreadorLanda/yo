import { useEffect, useState } from 'react';
import { bytes, seconds } from '../src/say.ts';
import type { Sending } from '../src/types.ts';
import { ask, host, Refused } from './host.ts';
import { Icon } from './icon.tsx';
import { Qr } from './qr.tsx';
import { use } from './store.ts';
import { say, ui } from './ui.ts';
import { useWords, words } from './words/index.ts';

/** What the two ways out of the Studio have in common: the account, the thread that is drawn as things go, and a link to pass on. */

export const lang = () => ui.get().lang;
/** What went wrong, in one sentence and what to do about it. */
export const whyOf = (e: unknown): { what: string; why?: string } =>
  e instanceof Refused ? { what: e.message, why: e.why } : { what: (e as Error).message };

/** Escape closes what is open, also when what had the keyboard is no longer there. */
export function useEscape(close: (() => void) | undefined): void {
  useEffect(() => {
    if (!close) return;
    const hear = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      close();
    };
    addEventListener('keydown', hear, true);
    return () => removeEventListener('keydown', hear, true);
  }, [close]);
}

/** Counts down to a moment, in minutes and seconds. */
export function useClock(until: number): string {
  const [, again] = useState(0);
  useEffect(() => {
    const clock = setInterval(() => again((n) => n + 1), 1000);
    return () => clearInterval(clock);
  }, [until]);
  const left = Math.max(0, Math.round((until - Date.now()) / 1000));
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
}

/** This computer is not known yet: the phone of whoever makes the game says who they are. Nothing is typed here. */
export function SignIn() {
  const w = useWords();
  const login = use(host, (h) => h.login);
  return (
    <div className="signin">
      <h2>{w.ways.connect}</h2>
      <p>{w.ways.connectMore}</p>
      {login ? <Code until={login.until} code={login.code} link={login.link} /> : <Going />}
    </div>
  );
}
function Code({ code, link, until }: { code: string; link: string; until: number }) {
  const w = useWords();
  const left = useClock(until);
  return (
    <>
      <Qr of={link} size={196} label={w.ways.scan} />
      <p>
        {w.ways.type} <strong className="code-typed">{code}</strong>
      </p>
      <p className="quiet">
        {w.ways.waits} <span className="clock">{left}</span>
      </p>
    </>
  );
}

/** Something is being asked of the server: the thread, with its light running. */
export const Going = ({ children }: { children?: string }) => (
  <div className="going" role="status">
    <i />
    {children ? <p>{children}</p> : null}
  </div>
);

/** How much has gone, as a thread that is drawn. */
export function Progress({ sending }: { sending: Sending | null }) {
  const w = useWords();
  const l = use(ui, (u) => u.lang);
  const [began] = useState(() => ({ at: performance.now(), sent: 0 }));
  if (!sending || sending.step === 'asks') return <Going>{w.ways.looks}</Going>;
  if (sending.step === 'checks') return <Going>{w.ways.checks}</Going>;
  const { sent, total, waits } = sending;
  const took = performance.now() - began.at;
  const left = sent && took > 2000 ? ((total - sent) * took) / sent : 0;
  return (
    <div className="gone" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={sent}>
      <div>
        <i style={{ width: `${total ? (sent / total) * 100 : 0}%` }} />
      </div>
      <p>{waits ? w.ways.fell : w.ways.sent(bytes(sent, l), bytes(total, l), left > 1500 ? seconds(left, l) : '')}</p>
    </div>
  );
}

export async function copy(text: string): Promise<void> {
  await navigator.clipboard?.writeText(text).catch(() => {});
  say(words().console.copied);
}
export function Link({ to }: { to: string }) {
  const w = useWords();
  return (
    <button type="button" className="link" onClick={() => void copy(to)} data-tip={w.ways.copy}>
      <span>{to.replace(/^https?:\/\//, '')}</span>
      <Icon name="copy" size={16} />
    </button>
  );
}

export const stopAsking = (): void => {
  if (host.get().login) void ask('login-stop').catch(() => {});
};
