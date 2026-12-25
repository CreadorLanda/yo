import { hostname } from 'node:os';
import { accountOn, apiOf, forgetAccount, keepAccount } from '../account.ts';
import { Api, Refused, Unreached } from '../api.ts';
import { objectOf } from '../creations.ts';
import { EXIT, Fail } from '../fail.ts';
import { wrap } from '../out.ts';
import { qrLines } from '../qr.ts';
import type { Run } from '../run.ts';
import { connect, speaking } from './with-account.ts';

type Creator = { handle: string; name: string; strikes: number };
const creatorIn = (raw: unknown): Creator => {
  const c = objectOf(objectOf(raw).creator);
  return { handle: String(c.handle ?? ''), name: String(c.name ?? ''), strikes: Number(c.strikes) || 0 };
};
/** Who this computer is signed in as, by the server and not by what is written here. */
export const whoIs = async (api: Api): Promise<Creator> => creatorIn(await api.get('/creators/computers/this'));

export type LogIn = { code: string; link: string; seconds: number };
/**
 * Asks to be let in, and waits for the person to say yes on their phone. What is
 * shown is a code that is worth nothing to whoever sees it. The secret that gets
 * the token never leaves this computer.
 */
export async function logIn(base: string, name: string, { shown, signal }: { shown: (it: LogIn) => void; signal?: AbortSignal }): Promise<Creator> {
  const api = new Api(base, null);
  const asked = objectOf(await api.post('/creators/login', { name }, { tries: 2 }));
  const seconds = Number(asked.expires_in) || 600;
  const every = Math.min(30, Math.max(1, Number(asked.interval) || 2)) * 1000;
  shown({ code: String(asked.code), link: String(asked.link), seconds });
  for (const end = Date.now() + seconds * 1000; Date.now() < end && !signal?.aborted; ) {
    await new Promise((r) => setTimeout(r, every));
    if (signal?.aborted) break;
    try {
      const { status, body } = await api.ask('POST', '/creators/login/poll', { body: { secret: asked.secret }, signal });
      if (status === 202) continue;
      const token = objectOf(body).token;
      if (typeof token !== 'string' || !token) throw new Refused(502, '', {}, null);
      const who = creatorIn(body);
      keepAccount(base, { token, handle: who.handle, name: who.name });
      return who;
    } catch (e) {
      // The network of somebody who goes for their phone may well blink.
      if (e instanceof Unreached || (e instanceof Refused && e.status === 429)) continue;
      throw e;
    }
  }
  throw new Refused(410, 'expired', {}, null);
}

export const computerName = (flag?: unknown): string => (typeof flag === 'string' && flag.trim() ? flag.trim() : hostname().replace(/\.(local|lan|home)$/i, ''));

export async function login(run: Run): Promise<number> {
  const { out, w, flags } = run;
  const { ink } = out;
  const base = apiOf(flags.api, w);
  const was = accountOn(base);
  if (was) {
    const who = await whoIs(new Api(base, was.token)).catch((e: unknown) => {
      if (e instanceof Refused && e.status === 401 && !process.env.ZWO_TOKEN) return null;
      throw e;
    });
    if (who) {
      out.answer({ ok: true, handle: who.handle, name: who.name });
      out.say(`\n  ${ink.gold('◆')} ${w.login.already(who.handle)}${process.env.ZWO_TOKEN ? ` ${w.login.inCi}` : ''}\n`);
      return EXIT.ok;
    }
    forgetAccount(base);
  }

  let clock: ReturnType<typeof setInterval> | undefined;
  try {
    const who = await speaking(run, base, () =>
      logIn(base, computerName(flags.name), {
        shown({ code, link, seconds }) {
          if (out.json) return out.warn(`${w.login.scan}\n${link}\n${w.login.code} ${code}`);
          out.say(`\n  ${wrap(w.login.scan, out.width - 4, '  ')}\n`);
          // A camera needs dark on light, and only colours can promise that.
          if (out.coloured) for (const line of qrLines(link)) out.say(`    ${line}`);
          else out.say(`    ${link}`);
          out.say(`\n  ${w.login.code}  ${ink.bold(code)}\n`);
          const end = Date.now() + seconds * 1000;
          const beat = () => {
            const left = Math.max(0, Math.round((end - Date.now()) / 1000));
            out.now(`  ${ink.gold(left % 2 ? '◈' : '◇')} ${w.login.waiting}  ${ink.soft(`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`)}`);
          };
          beat();
          clock = setInterval(beat, 1000);
        },
      }).catch((e: unknown) => {
        if (e instanceof Refused && e.word === 'denied') throw new Fail('denied', w.login.denied, { code: EXIT.account });
        if (e instanceof Refused && e.word === 'expired') throw new Fail('expired', w.login.late, { next: 'zwo login', code: EXIT.account });
        throw e;
      }),
    );
    out.answer({ ok: true, handle: who.handle, name: who.name });
    out.say(`  ${ink.gold('◆')} ${w.login.done(who.name, who.handle)}\n`);
    return EXIT.ok;
  } finally {
    clearInterval(clock);
    out.wipe();
  }
}

export async function logout(run: Run): Promise<number> {
  const { out, w, flags } = run;
  const base = apiOf(flags.api, w);
  const was = accountOn(base);
  if (!was) {
    out.answer({ ok: true, was: null });
    out.say(`\n  ${w.login.nobody}\n`);
    return EXIT.ok;
  }
  // It is forgotten here whatever the server says: that is what was asked for.
  forgetAccount(base);
  let told = true;
  try {
    await new Api(base, was.token).ask('DELETE', '/creators/computers/this', { tries: 2 });
  } catch (e) {
    told = e instanceof Refused && e.status === 401;
  }
  out.answer({ ok: true, was: was.handle, told });
  out.say(`\n  ${w.login.out}${told ? '' : `\n  ${wrap(w.login.outOffline, out.width - 4, '  ')}`}\n`);
  return EXIT.ok;
}

export async function whoami(run: Run): Promise<number> {
  const { out, w } = run;
  const { api, base } = connect(run);
  const who = await speaking(run, base, () => whoIs(api));
  out.answer({ ok: true, ...who, api: base });
  out.say(`\n  ${out.ink.bold(who.name)} @${who.handle}  ${out.ink.soft(new URL(base).host)}${who.strikes ? `\n  ${out.ink.amber(w.login.strikes(who.strikes))}` : ''}\n`);
  return EXIT.ok;
}
