import { readFileSync, writeFileSync } from 'node:fs';
import { agree, canAsk } from '../ask.ts';
import type { Api } from '../api.ts';
import type { Built } from '../build.ts';
import { Checker } from '../check.ts';
import { after, byRelease, highestOf, publicOf, type Mine, type Version } from '../creations.ts';
import { EXIT, Fail } from '../fail.ts';
import { weightOf } from '../files.ts';
import { editJson } from '../json.ts';
import { threadBar, wrap } from '../out.ts';
import type { Project } from '../project.ts';
import type { Run } from '../run.ts';
import { bytes, seconds } from '../say.ts';
import { Changed, NotTaken, send } from '../send.ts';
import { keepMaps, memoryOf } from '../sent.ts';
import { mineOf, whoIs } from '../server.ts';
import type { Both, Manifest, Sending } from '../types.ts';
import { listOf, looksWhy, whyWords } from '../way.ts';
import { findingsOf } from './check.ts';
import { sayFindings } from './say-findings.ts';
import { connect, speaking } from './with-account.ts';

const BETA_DAYS = 90;

/** What will be seen of it: its name, what it is, what it may do, and what is new since the one that people have. */
async function sayCard(m: Manifest, built: Built, mine: Mine | null, { out, w, lang }: Run): Promise<void> {
  const { ink } = out;
  const is = publicOf(mine);
  const checker = new Checker();
  const { permissions } = await checker.formats().finally(() => checker.close());
  const about = (m.about ?? {}) as Partial<Both>;
  const size = weightOf(built.files.values());
  out.say(`\n  ${ink.bold(String(m.name))} ${String(m.release)}  ${ink.soft(`${w.build.files(built.files.size)}, ${bytes(size, lang)}`)}`);
  if (about[lang]) out.say(`  ${wrap(about[lang], out.width - 4, '  ')}`);
  out.say();
  const asks = listOf(m.permissions);
  const fresh = (it: string, before: string[]) => (is && !before.includes(it) ? `  ${ink.amber(w.send.added)}` : '');
  if (asks.length) {
    out.say(`  ${w.send.can}`);
    for (const p of asks) {
      const means = permissions.find((it) => it.name === p)?.means[lang] ?? p;
      out.say(`    ${ink.gold('◆')} ${wrap(means, out.width - 8, '      ')}${fresh(p, is?.permissions ?? [])}`);
    }
  } else out.say(`  ${w.send.cannot}`);
  const hosts = listOf(m.network);
  if (hosts.length) out.say(`\n  ${w.send.talks}\n${hosts.map((h) => `    ${ink.gold('◆')} ${h}${fresh(h, is?.network ?? [])}`).join('\n')}`);
  out.say();
}

/** How much has gone, how fast, and how long is left, in one line that is written over. */
export function progressLine(run: Run): (s: Sending) => void {
  const { out, w, lang } = run;
  const { ink } = out;
  const wide = Math.max(12, Math.min(30, out.width - 52));
  const began = Date.now();
  let first: { at: number; sent: number } | null = null;
  return (s) => {
    if (s.step === 'asks') return out.now(`  ${ink.gold('◈')} ${w.send.looks}`);
    if (s.step === 'checks') return out.now(`  ${threadBar(1, wide, ink)}  ${w.send.checks}`);
    if (!s.total) return;
    first ??= { at: Date.now(), sent: s.sent };
    const [took, gone] = [Date.now() - first.at, s.sent - first.sent];
    const left = took > 1500 && gone > 0 ? ((s.total - s.sent) * took) / gone : null;
    const more = s.waits
      ? ink.amber(w.send.waits)
      : ink.soft(
          [
            w.send.sends(bytes(s.sent, lang), bytes(s.total, lang)),
            left && left > 1000 && Date.now() - began > 2000 ? w.send.left(seconds(left, lang)) : '',
          ]
            .filter(Boolean)
            .join('  '),
        );
    out.now(`  ${threadBar(s.sent / s.total, wide, ink)}  ${more}`);
  };
}

/** Sends it, and answers with the version as the server has it. What it refuses is said like any finding. */
export async function sendBuilt(
  run: Run,
  api: Api,
  {
    project,
    built,
    channel,
    notes,
    told,
  }: { project: Project; built: Built; channel: 'public' | 'beta'; notes?: string; told?: (s: Sending) => void },
): Promise<Version> {
  const { w, out } = run;
  try {
    const { version } = await send(api, built.files, { creation: String(built.manifest!.id), channel, notes, memory: memoryOf(project.root), told });
    keepMaps(project, built);
    return version;
  } catch (e) {
    out.wipe();
    if (e instanceof NotTaken) {
      sayFindings(e.findings, run, { project });
      throw Object.assign(new Fail('refused', w.send.refused), { findings: e.findings });
    }
    if (e instanceof Changed) throw new Fail('changed', w.send.changed(e.path), { why: w.send.changedWhy });
    throw e;
  }
}

const sending = (channel: 'public' | 'beta') =>
  async function (run: Run): Promise<number> {
    const { out, w, flags, me } = run;
    const { ink } = out;
    const { api, base } = connect(run);
    const ask = canAsk() && !out.json && !flags.yes;

    out.now(`  ${ink.gold('◈')} ${w.send.looks}`);
    let { findings, project, built } = await findingsOf(run, { maps: true, public: channel === 'public' });
    let m = built.manifest!;
    const [who, mine] = await speaking(run, base, () => Promise.all([whoIs(api), mineOf(api, String(m.id))]));
    out.wipe();

    if (findings.some((f) => f.level === 'error')) {
      out.answer({ ok: false, error: { id: 'findings', what: w.send.needs }, findings });
      sayFindings(findings, run, { project });
      out.say(`  ${w.send.needs}\n`);
      return EXIT.wrong;
    }
    const highest = highestOf(mine);
    if (highest && byRelease(String(m.release), highest.release) <= 0) {
      const to = after(highest.release);
      const low = new Fail('release_too_low', w.send.low(String(m.release), highest.release), { why: w.send.lowWhy });
      if (!ask) throw low;
      out.say(`\n  ${wrap(low.message, out.width - 4, '  ')}`);
      if (!(await agree({ in: process.stdin, out: process.stdout, ink }, w.send.raise(to), w.send.yes))) return EXIT.ok;
      writeFileSync(project.manifest, editJson(readFileSync(project.manifest, 'utf8'), ['release'], to));
      ({ findings, project, built } = await findingsOf(run, { ran: !!project.public, maps: true, public: channel === 'public' }));
      m = built.manifest!;
    }

    await sayCard(m, built, mine, run);
    if (findings.length) sayFindings(findings, run, { project });
    if (channel === 'beta') out.say(`  ${wrap(w.send.beta(BETA_DAYS), out.width - 4, '  ')}`);
    else out.say(`  ${wrap(whyWords(looksWhy(m, mine, who.strikes), mine, w), out.width - 4, '  ')}`);

    if (!flags.yes) {
      if (!ask) throw new Fail('yes', w.send.needsYes, { why: w.send.needsYesWhy, code: EXIT.misuse });
      if (!(await agree({ in: process.stdin, out: process.stdout, ink }, channel === 'beta' ? w.send.asks.beta : w.send.asks.submit, w.send.yes)))
        return EXIT.ok;
    }
    out.say();
    const notes = typeof flags.notes === 'string' ? flags.notes : undefined;
    const version = await speaking(run, base, () => sendBuilt(run, api, { project, built, channel, notes, told: progressLine(run) }));
    out.answer({ ok: true, version });
    const state = version.state === 'public' || version.state === 'testing' ? version.state : 'review';
    out.say(`  ${ink.gold('◆')} ${ink.bold(`${String(m.name)} ${version.release}`)}  ${w.send.sent[state]}`);
    out.say(`\n  ${wrap(w.send.then[state], out.width - 4, '  ')}  ${ink.violet(`${me} ${state === 'testing' ? 'testers link' : 'status'}`)}\n`);
    return EXIT.ok;
  };
export const submit = sending('public');
export const beta = sending('beta');
