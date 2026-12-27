import { agree, canAsk } from '../ask.ts';
import { publicOf, type Version } from '../creations.ts';
import { EXIT, Fail } from '../fail.ts';
import type { Run } from '../run.ts';
import { publishable } from '../way.ts';
import { mineOf } from '../server.ts';
import { connect, creationOf, speaking } from './with-account.ts';

/** Asks once, or takes `--yes`. False when the person said no. */
async function sure({ out, w, flags }: Run, question: string): Promise<boolean> {
  if (flags.yes) return true;
  if (!canAsk() || out.json) throw new Fail('yes', w.send.needsYes, { why: w.send.needsYesWhy, code: EXIT.misuse });
  return agree({ in: process.stdin, out: process.stdout, ink: out.ink }, question, w.send.yes);
}

/** Puts an approved version in the gallery, also an older one: going back is one step, and at once. */
export async function publish(run: Run): Promise<number> {
  const { out, w, args, flags } = run;
  const { api, base } = connect(run);
  const id = creationOf(run, flags.id);
  const mine = await speaking(run, base, () => mineOf(api, id));
  if (!mine) throw new Fail('not_sent', w.status.noneYet, { why: w.status.noneYetWhy(id), next: 'zwo submit', code: EXIT.server });
  const can = publishable(mine);
  const all = can.length ? w.publish.whichWhy(can.map((v) => v.release).join(', ')) : w.publish.whichNone;
  if (!args[0]) throw new Fail('which', w.publish.which, { why: all, next: can[0] && `zwo publish ${can[0].release}`, code: EXIT.misuse });
  const is = publicOf(mine);
  if (is?.release === args[0]) {
    out.answer({ ok: true, release: is.release, build: is.build });
    out.say(`\n  ${out.ink.gold('◆')} ${w.publish.isThere(is.release)}\n`);
    return EXIT.ok;
  }
  const next = can.find((v) => v.release === args[0] || v.build === args[0]);
  if (!next) throw new Fail('release', w.publish.noRelease(args[0]), { why: all });
  if (!(await sure(run, is ? w.publish.instead(next.release, is.release) : w.publish.asks(next.release)))) return EXIT.ok;
  await speaking(run, base, () => api.post(`/creators/versions/${next.build}/publish`));
  out.answer({ ok: true, release: next.release, build: next.build });
  out.say(`\n  ${out.ink.gold('◆')} ${w.publish.done(next.release)}\n`);
  return EXIT.ok;
}

/** Takes back a version that waits to be looked at, or that a few people are trying. */
export async function withdraw(run: Run): Promise<number> {
  const { out, w, args, flags } = run;
  const { api, base } = connect(run);
  const id = creationOf(run, flags.id);
  const mine = await speaking(run, base, () => mineOf(api, id));
  const can = (mine?.versions ?? []).filter((v): v is Version => ['review', 'approved', 'testing'].includes(v.state));
  const order = ['review', 'approved', 'testing'];
  const it = args[0]
    ? can.find((v) => v.release === args[0] || v.build === args[0])
    : can.sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state))[0];
  if (!it) throw new Fail('nothing', w.publish.nothingOut, { next: 'zwo status' });
  if (it.state === 'testing' && !out.json) out.say(`\n  ${w.publish.takeOutBeta}`);
  if (!(await sure(run, w.publish.takeOut(it.release)))) return EXIT.ok;
  await speaking(run, base, () => api.post(`/creators/versions/${it.build}/withdraw`));
  out.answer({ ok: true, release: it.release, build: it.build });
  out.say(`\n  ${out.ink.gold('◆')} ${w.publish.out(it.release)}\n`);
  return EXIT.ok;
}
