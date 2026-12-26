import { accountOn, apiOf, forgetAccount } from '../account.ts';
import { Api, Refused } from '../api.ts';
import { EXIT, Fail } from '../fail.ts';
import { wrap } from '../out.ts';
import { qrLines } from '../qr.ts';
import type { Run } from '../run.ts';
import { computerName, logIn, whoIs } from '../server.ts';
import { connect, speaking } from './with-account.ts';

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
            out.now(
              `  ${ink.gold(left % 2 ? '◈' : '◇')} ${w.login.waiting}  ${ink.soft(`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`)}`,
            );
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
  out.say(
    `\n  ${out.ink.bold(who.name)} @${who.handle}  ${out.ink.soft(new URL(base).host)}${who.strikes ? `\n  ${out.ink.amber(w.login.strikes(who.strikes))}` : ''}\n`,
  );
  return EXIT.ok;
}
