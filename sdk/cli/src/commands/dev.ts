import { emitKeypressEvents } from 'node:readline';
import { apiOf } from '../account.ts';
import { canAsk } from '../ask.ts';
import { Browser, NoChrome } from '../chrome/browser.ts';
import { openInBrowser } from '../editor.ts';
import { EXIT, Fail } from '../fail.ts';
import { openProject } from '../project.ts';
import type { Run } from '../run.ts';
import { Hands } from '../studio/hands.ts';
import { Studio } from '../studio/studio.ts';
import { sayProblems } from './say-problems.ts';

/** Opens the Studio, and stays until it is told to go. */
export async function dev(run: Run): Promise<number> {
  const { args, flags, out, w, lang, cwd } = run;
  const { ink } = out;
  const project = openProject(args[0], cwd, w);
  const phones = flags.phones as number | undefined;
  if (phones !== undefined && !(Number.isInteger(phones) && phones >= 1 && phones <= 8))
    throw new Fail('phones', w.dev.phones, { code: EXIT.misuse });

  const studio = await Studio.open({ project, lang, w, port: flags.port as number | undefined, phones, api: apiOf(flags.api, w) }).catch(
    (e: NodeJS.ErrnoException) => {
      throw e.code === 'EADDRINUSE' || e.code === 'EACCES' ? new Fail('port', w.dev.port(Number(flags.port)), { next: 'zwo dev --port 5000' }) : e;
    },
  );
  const { url } = studio.host;
  const name = () => String(studio.host.state.manifest?.name || studio.host.state.project.name);
  out.answer({ ok: true, url });
  out.say(`\n  ${ink.bold(name())}  ${ink.violet(url)}\n`);

  let browser: Browser | null = null;
  const open = async (): Promise<void> => {
    if (flags.browser) return openInBrowser(url);
    if (browser) return;
    try {
      browser = await Browser.open({ window: `${url}?window` });
      void browser.closed.then(() => (browser = null));
      await Hands.on(await browser.first(url));
    } catch (e) {
      // Without one of those browsers the Studio is a page like any other, and nearly all of it works.
      if (!(e instanceof NoChrome)) throw e;
      browser = null;
      openInBrowser(url);
    }
  };

  /** One line, that says how it is now. What does not build is said here as well, for whoever looks here. */
  const state = () => {
    const { problems, round } = studio.host.state;
    const errors = problems.filter((p) => p.level === 'error');
    if (errors.length) sayProblems(errors, out, 1);
    else if (round) out.now(`  ${ink.gold('◆')} ${w.dev.ready(round.ms)}`);
  };
  studio.hear(state);
  state();
  if (canAsk() && flags.open !== false) await open();

  const isTold = canAsk() && process.stdin.isTTY;
  if (isTold) out.say(`  ${[`${ink.bold('O')} ${w.dev.keys.open}`, `${ink.bold('Q')} ${w.dev.keys.quit}`].join('    ')}\n`);
  state();
  await new Promise<void>((done) => {
    process.once('SIGINT', done);
    process.once('SIGTERM', done);
    if (!isTold) return;
    emitKeypressEvents(process.stdin);
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.on('keypress', (_: string, key: { name?: string; ctrl?: boolean }) => {
      if (key.name === 'q' || (key.ctrl && key.name === 'c')) done();
      else if (key.name === 'o') void open();
    });
  });
  if (isTold) {
    process.stdin.setRawMode(false);
    process.stdin.pause();
  }
  out.wipe();
  await Promise.all([(browser as Browser | null)?.close(), studio.close()]);
  return EXIT.ok;
}
