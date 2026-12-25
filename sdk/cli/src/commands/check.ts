import path from 'node:path';
import { Checker } from '../check.ts';
import { EXIT } from '../fail.ts';
import { libraryOf, Maps } from '../maps.ts';
import { builderOf } from '../build.ts';
import type { Run } from '../run.ts';
import type { Finding } from '../types.ts';
import { buildFor } from './build.ts';
import { sayFindings } from './say-findings.ts';

/**
 * What the server would say. It looks at what would be sent, which is small and
 * on one line, so for the places it looks a second time at the same program as
 * it is written.
 */
export async function findingsOf(run: Run, how: { maps?: boolean } = {}): Promise<{ findings: Finding[]; report: Awaited<ReturnType<Checker['check']>>; project: Awaited<ReturnType<typeof buildFor>>['project']; built: Awaited<ReturnType<typeof buildFor>>['built'] }> {
  const { project, built } = await buildFor(run, how);
  const checker = new Checker();
  try {
    const report = await checker.check(built.kind, built.files);
    if (project.how !== 'build' || !report.findings.some((f) => f.line && !f.path.endsWith('.json'))) return { findings: report.findings, report, project, built };
    const builder = builderOf(project, { dev: true }, run.w);
    const open = await builder.build();
    await builder.close();
    const maps = new Maps(open.maps, path.relative(project.root, project.out).replaceAll('\\', '/') || '.');
    const readable = await checker.check(built.kind, open.files);
    const key = (f: Finding) => `${f.rule}\0${f.path}\0${f.message.en}`;
    const places = new Map<string, Finding[]>();
    for (const f of readable.findings) places.set(key(f), [...(places.get(key(f)) ?? []), f]);
    const findings = report.findings.map((f) => {
      const same = places.get(key(f))?.shift();
      const spot = same?.line ? maps.spot(same.path, same.line, 1) : null;
      const library = spot && libraryOf(spot.file);
      return library ? { ...f, library } : spot ? { ...f, spot } : f;
    });
    return { findings, report, project, built };
  } finally {
    await checker.close();
  }
}

export async function check(run: Run): Promise<number> {
  const { out, w, me } = run;
  const { findings, report, project } = await findingsOf(run);
  const errors = findings.filter((f) => f.level === 'error').length;
  out.answer({ ok: !errors, hash: report.hash, size: report.size, findings });
  if (findings.length) sayFindings(findings, run, { project });
  if (!errors) out.say(`${findings.length ? '' : '\n'}  ${out.ink.gold('◆')} ${w.check.clean} ${w.check.next(out.ink.violet(`${me} submit`))}\n`);
  return errors ? EXIT.wrong : EXIT.ok;
}
