import { byRelease, listOf, readMine, type Mine, type Version } from '../creations.ts';
import { EXIT, Fail } from '../fail.ts';
import type { Lang, Words } from '../lang.ts';
import { columns, threadSteps, wrap, type Step } from '../out.ts';
import type { Run } from '../run.ts';
import { rootOf } from '../project.ts';
import { agoOf, dayOf } from '../when.ts';
import { connect, creationOf, mineOf, speaking } from './with-account.ts';

/** Still on its way somewhere, or where people have it. The rest is history. */
const LIVE = ['checking', 'review', 'approved', 'public', 'testing'];
const LOOKS_EVERY = 5000;
const BEFORE_MOST = 8;

/** The way of a version to the gallery, as far as it went. */
export function wayOf(v: Version, w: Words, lang: Lang, now = Date.now()): Step[] {
  const { steps, states } = w.status;
  const past = (name: string, at: string | null) => ({ name: at ? `${name}  ${agoOf(at, w, lang, now)}` : name, state: 'done' as const });
  const way: Step[] = [past(steps.sent, v.sentAt || null), { name: steps.checked, state: v.state === 'checking' ? 'now' : 'done' }];
  if (v.channel === 'beta') return [...way, { name: `${states[v.state][0].toUpperCase()}${states[v.state].slice(1)}${v.state === 'testing' && v.expiresAt ? `, ${w.status.until(dayOf(v.expiresAt, lang, now))}` : ''}`, state: v.state === 'testing' ? 'done' : 'broken' }];
  if (v.state === 'refused') return [...way, { name: `${states.refused[0].toUpperCase()}${states.refused.slice(1)}${v.decidedAt ? `  ${agoOf(v.decidedAt, w, lang, now)}` : ''}`, state: 'broken' }, { name: steps.public, state: 'next' }];
  if (v.state === 'checking' || v.state === 'review') return [...way, { name: w.status.waiting, state: v.state === 'review' ? 'now' : 'next' }, { name: steps.public, state: 'next' }];
  // One that asked for nothing new went out without anybody having to look at it first.
  return [...way, ...(v.decidedAt ? [past(steps.review, v.decidedAt)] : []), v.state === 'public' ? past(steps.public, v.publishedAt) : { name: steps.public, state: 'next' }];
}

/** The versions to show with their whole way: what is out there, what is on its way, and a refusal that nothing came after. */
export function shownOf(m: Mine): { live: Version[]; before: Version[] } {
  const all = [...m.versions].sort((a, b) => b.sentAt.localeCompare(a.sentAt));
  const last = all.find((v) => v.channel === 'public');
  const live = all.filter((v) => LIVE.includes(v.state) || (v === last && v.state === 'refused'));
  return { live, before: all.filter((v) => !live.includes(v)).slice(0, BEFORE_MOST) };
}

function sayOne(m: Mine, { out, w, lang }: Run): void {
  const { ink } = out;
  const { live, before } = shownOf(m);
  const counts = [m.counts.users ? w.status.people(m.counts.users) : '', m.counts.testers ? w.status.testers(m.counts.testers) : ''].filter(Boolean).join(', ');
  out.say(`\n  ${ink.bold(m.name)}  ${ink.soft([m.id, counts].filter(Boolean).join('  '))}`);
  if (m.off) out.say(`\n  ${ink.red('✕')} ${w.status.off}${m.offReason ? `\n    ${wrap(m.offReason, out.width - 6, '    ')}` : ''}`);
  if (!m.listed) out.say(`  ${ink.amber(w.status.unlisted)}`);
  for (const v of live) {
    out.say(`\n  ${ink.bold(v.release)}${v.notes ? `  ${ink.soft(v.notes.split('\n')[0].slice(0, 80))}` : ''}\n`);
    for (const line of threadSteps(wayOf(v, w, lang), ink)) out.say(line);
    if (v.state === 'refused' && v.reason) out.say(`     ${wrap(v.reason, out.width - 8, '     ')}`);
  }
  if (before.length) {
    out.say(`\n  ${w.status.before}\n`);
    for (const line of columns(before.map((v) => [v.release, w.status.states[v.state], v.sentAt ? agoOf(v.sentAt, w, lang) : '', v.reason.split('\n')[0].slice(0, 60)]))) out.say(`  ${ink.soft(line)}`);
  }
  out.say();
}

export async function status(run: Run): Promise<number> {
  const { out, w, args, flags, cwd } = run;
  const { ink } = out;
  const { api, base } = connect(run);
  // Outside a project and with nothing named, all of them.
  if (!args[0] && !rootOf(cwd)) {
    const all = await speaking(run, base, async () => listOf(await api.get('/creators/creations')).flatMap((m) => readMine(m) ?? []));
    out.answer({ ok: true, items: all });
    if (!all.length) out.say(`\n  ${w.status.none}\n`);
    else {
      out.say();
      const stateOf = (m: Mine) => {
        const [first] = shownOf(m).live;
        return m.off ? ink.red(w.status.off) : first ? `${first.release} ${w.status.states[first.state]}` : '';
      };
      for (const line of columns(all.map((m) => [ink.bold(m.name), stateOf(m), ink.soft(m.id), ink.soft(m.counts.users ? w.status.people(m.counts.users) : '')]))) out.say(`  ${line}`);
      out.say();
    }
    return EXIT.ok;
  }

  const id = creationOf(run, args[0]);
  const look = () => speaking(run, base, () => mineOf(api, id));
  let mine = await look();
  if (!mine) throw new Fail('not_sent', w.status.noneYet, { why: w.status.noneYetWhy(id), next: 'zwo submit', code: EXIT.server });
  if (!out.json) sayOne(mine, run);
  const waits = (m: Mine) => m.versions.find((v) => v.state === 'checking' || v.state === 'review');
  const watched = waits(mine);
  if (flags.watch && watched) {
    for (let n = 0; ; n++) {
      out.now(`  ${ink.gold(n % 2 ? '◈' : '◇')} ${w.status.watching}`);
      await new Promise((r) => setTimeout(r, LOOKS_EVERY));
      mine = (await look()) ?? mine;
      const now = mine.versions.find((v) => v.build === watched.build);
      if (!now || (now.state !== 'review' && now.state !== 'checking')) break;
    }
    if (!out.json) sayOne(mine, run);
    const now = mine.versions.find((v) => v.build === watched.build);
    out.answer({ ok: true, ...mine });
    return now?.state === 'refused' ? EXIT.wrong : EXIT.ok;
  }
  out.answer({ ok: true, ...mine });
  return EXIT.ok;
}

/** The ones that a creator may put in the gallery: approved ones, and those that were there and whose files are kept. */
export const publishable = (m: Mine): Version[] =>
  m.versions
    .filter((v) => v.channel === 'public' && v.kept && (v.state === 'approved' || (v.publishedAt && v.state === 'replaced') || (v.publishedAt && v.state === 'withdrawn')))
    .sort((a, b) => byRelease(b.release, a.release));
