import path from 'node:path';
import { Checker } from '../check.ts';
import { EXIT, Fail } from '../fail.ts';
import { libraryOf, Maps } from '../maps.ts';
import { apiOf } from '../account.ts';
import { builderOf } from '../build.ts';
import { NoChrome } from '../chrome/browser.ts';
import { mend } from '../mend.ts';
import { lookAtOpening } from '../opens.ts';
import type { Run } from '../run.ts';
import { teamOn } from '../server.ts';
import { lookAtTypes } from '../types-check.ts';
import type { Finding } from '../types.ts';
import { lookAtWorlds } from '../world-kit.ts';
import { buildFor } from './build.ts';
import { sayFindings } from './say-findings.ts';

/**
 * What the server would say. It looks at what would be sent, which is small and
 * on one line, so for the places it looks a second time at the same program as
 * it is written.
 */
export async function findingsOf(
  run: Run,
  how: { maps?: boolean; public?: boolean; ran?: boolean } = {},
): Promise<{
  findings: Finding[];
  report: Awaited<ReturnType<Checker['check']>>;
  project: Awaited<ReturnType<typeof buildFor>>['project'];
  built: Awaited<ReturnType<typeof buildFor>>['built'];
}> {
  const { project, built } = await buildFor(run, how);
  const ours = (await Promise.all([lookAtWorlds(project), lookAtOpening(project, built.manifest), lookAtTypes(project)])).flat();
  const checker = new Checker();
  const as = { team: await teamOn(apiOf(run.flags.api, run.w), built.manifest?.id), public: how.public };
  try {
    const report = await checker.check(built.kind, built.files, as);
    if (project.how !== 'build' || !report.findings.some((f) => f.line && !f.path.endsWith('.json')))
      return { findings: [...report.findings, ...ours], report, project, built };
    const builder = builderOf(project, { dev: true }, run.w);
    const open = await builder.build();
    await builder.close();
    const maps = new Maps(open.maps, path.relative(project.root, project.out).replaceAll('\\', '/') || '.');
    const readable = await checker.check(built.kind, open.files, as);
    const key = (f: Finding) => `${f.rule}\0${f.path}\0${f.message.en}`;
    const places = new Map<string, Finding[]>();
    for (const f of readable.findings) places.set(key(f), [...(places.get(key(f)) ?? []), f]);
    const findings = report.findings.map((f) => {
      const same = places.get(key(f))?.shift();
      const spot = same?.line ? maps.spot(same.path, same.line, 1) : null;
      const library = spot && libraryOf(spot.file);
      return library ? { ...f, library } : spot ? { ...f, spot } : f;
    });
    return { findings: [...findings, ...ours], report, project, built };
  } finally {
    await checker.close();
  }
}

/** Repairs what can be, says what was done, and looks again at what is left. */
async function repair(run: Run, was: Awaited<ReturnType<typeof findingsOf>>): Promise<typeof was> {
  const { out, w, lang } = run;
  const { project, built, findings } = was;
  const done = await mend({ project, kind: built.kind, manifest: built.manifest, findings, lang, w }).catch((e: unknown) => {
    throw e instanceof NoChrome ? new Fail('chrome', w.test.noChrome, { why: w.test.noChromeWhy }) : e;
  });
  if (!done.length) {
    if (findings.length) out.say(`\n  ${out.ink.soft(w.check.mended.nothing)}`);
    return was;
  }
  out.say();
  for (const { file, how } of done) out.say(`  ${out.ink.gold('◆')} ${out.ink.bold(file)} ${how}`);
  return findingsOf(run, { ran: true });
}

export async function check(run: Run): Promise<number> {
  const { out, w, me } = run;
  let looked = await findingsOf(run);
  if (run.flags.fix) looked = await repair(run, looked);
  const { findings, report, project } = looked;
  const errors = findings.filter((f) => f.level === 'error').length;
  out.answer({ ok: !errors, hash: report.hash, size: report.size, findings });
  if (findings.length) sayFindings(findings, run, { project });
  if (!errors) out.say(`${findings.length ? '' : '\n'}  ${out.ink.gold('◆')} ${w.check.clean} ${w.check.next(out.ink.violet(`${me} submit`))}\n`);
  return errors ? EXIT.wrong : EXIT.ok;
}
