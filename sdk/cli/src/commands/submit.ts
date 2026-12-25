import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { agree, canAsk } from '../ask.ts';
import type { Api } from '../api.ts';
import type { Built } from '../build.ts';
import { Checker } from '../check.ts';
import { after, byRelease, highestOf, publicOf, type Mine, type Version } from '../creations.ts';
import { EXIT, Fail } from '../fail.ts';
import { treeHash, weightOf } from '../files.ts';
import { editJson } from '../json.ts';
import { threadBar, wrap } from '../out.ts';
import { configFolder } from '../places.ts';
import type { Project } from '../project.ts';
import type { Run } from '../run.ts';
import { bytes, seconds } from '../say.ts';
import { scratch } from '../scratch.ts';
import { Changed, NotTaken, send, type Begun, type Memory, type Sending } from '../send.ts';
import type { Both, Manifest } from '../types.ts';
import { findingsOf } from './check.ts';
import { whoIs } from './login.ts';
import { sayFindings } from './say-findings.ts';
import { connect, mineOf, speaking } from './with-account.ts';

const BETA_DAYS = 90;
const AGES = ['4+', '9+', '13+', '16+', '18+'];
const KEPT_MAPS = 12;

export type Why = 'first' | 'permissions' | 'network' | 'age' | 'name' | 'strikes';
const listOf = (v: unknown): string[] => (Array.isArray(v) ? v.filter((it): it is string => typeof it === 'string') : []);

/**
 * Why a person of the team will look at it, or none when it goes out by itself.
 * It is the server that decides. This is for nobody to be surprised by it.
 */
export function looksWhy(m: Manifest, mine: Mine | null, strikes: number): Why[] {
  const is = publicOf(mine);
  if (!is) return ['first'];
  const why: Why[] = [];
  if (strikes) why.push('strikes');
  if (listOf(m.permissions).some((p) => !is.permissions.includes(p))) why.push('permissions');
  if (listOf(m.network).some((h) => !is.network.includes(h))) why.push('network');
  if (AGES.indexOf(String(m.age_rating)) < AGES.indexOf(is.ageRating)) why.push('age');
  if (mine!.name !== m.name) why.push('name');
  return why;
}

/** Where an upload was, for one folder. Somebody whose light went out goes on from there. */
export function memoryOf(root: string): Memory {
  const file = path.join(configFolder(), 'uploads', `${Buffer.from(root).toString('base64url').slice(-120)}.json`);
  return {
    get() {
      try {
        return JSON.parse(readFileSync(file, 'utf8')) as Begun;
      } catch {
        return null;
      }
    },
    set(it) {
      if (!it) return rmSync(file, { force: true });
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, JSON.stringify(it));
    },
  };
}

/** The maps of what was sent stay here, so that what breaks on a tester's phone is told in the lines of its author. */
export function keepMaps(project: Project, built: Built): void {
  if (!built.maps.size) return;
  const folder = path.join(scratch(project.root, 'sent'), treeHash(built.files.values()));
  mkdirSync(folder, { recursive: true });
  for (const [name, map] of built.maps) writeFileSync(path.join(folder, `${name.replaceAll('/', '__')}.map`), map);
  const all = readdirSync(path.dirname(folder)).map((f) => path.join(path.dirname(folder), f));
  for (const old of all.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs).slice(KEPT_MAPS)) rmSync(old, { recursive: true, force: true });
}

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
    const more = s.waits ? ink.amber(w.send.waits) : ink.soft([w.send.sends(bytes(s.sent, lang), bytes(s.total, lang)), left && left > 1000 && Date.now() - began > 2000 ? w.send.left(seconds(left, lang)) : ''].filter(Boolean).join('  '));
    out.now(`  ${threadBar(s.sent / s.total, wide, ink)}  ${more}`);
  };
}

/** Sends it, and answers with the version as the server has it. What it refuses is said like any finding. */
export async function sendBuilt(run: Run, api: Api, { project, built, channel, notes, told }: { project: Project; built: Built; channel: 'public' | 'beta'; notes?: string; told?: (s: Sending) => void }): Promise<Version> {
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
    let { findings, project, built } = await findingsOf(run, { maps: true });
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
      ({ findings, project, built } = await findingsOf(run, { maps: true }));
      m = built.manifest!;
    }

    await sayCard(m, built, mine, run);
    if (findings.length) sayFindings(findings, run, { project });
    if (channel === 'beta') out.say(`  ${wrap(w.send.beta(BETA_DAYS), out.width - 4, '  ')}`);
    else {
      const why = looksWhy(m, mine, who.strikes);
      const is = publicOf(mine);
      if (why[0] === 'first') out.say(`  ${wrap(w.send.first, out.width - 4, '  ')}`);
      else if (why.length) out.say(`  ${wrap(`${w.send.was(is!.release)} ${w.send.seen} ${why.map((it) => w.send.why[it as Exclude<Why, 'first'>]).join(', ')}.`, out.width - 4, '  ')}`);
      else out.say(`  ${wrap(`${w.send.was(is!.release)} ${w.send.quick}`, out.width - 4, '  ')}`);
    }

    if (!flags.yes) {
      if (!ask) throw new Fail('yes', w.send.needsYes, { why: w.send.needsYesWhy, code: EXIT.misuse });
      if (!(await agree({ in: process.stdin, out: process.stdout, ink }, channel === 'beta' ? w.send.asks.beta : w.send.asks.submit, w.send.yes))) return EXIT.ok;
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
