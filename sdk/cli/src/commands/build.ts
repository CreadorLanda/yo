import { existsSync } from 'node:fs';
import path from 'node:path';
import { builderOf, type Built } from '../build.ts';
import { lastOf, runIt } from '../export.ts';
import { EXIT, Fail } from '../fail.ts';
import { treeHash, weightOf } from '../files.ts';
import { bytes } from '../say.ts';
import { openProject, type Project } from '../project.ts';
import { hasOthers, putPackage } from '../put.ts';
import type { Run } from '../run.ts';
import { findingsOf } from './check.ts';
import { sayFindings } from './say-findings.ts';
import { sayProblems } from './say-problems.ts';

/** Puts a project together as it goes to the server: small, and without anything of this computer in it. */
export async function buildFor(
  { args, cwd, w, out, flags }: Run,
  { asked = args[0], maps = false, ran = false }: { asked?: string; maps?: boolean; ran?: boolean } = {},
): Promise<{ project: Project; built: Built }> {
  const project = openProject(asked, cwd, w);
  if (project.how === 'run' && !ran && flags.run !== false) {
    // What it wrote the last time is not what is in the project now.
    out.now(`  ${out.ink.gold('◈')} ${project.run}`);
    const it = await runIt(project);
    out.wipe();
    if (it.code) {
      out.say(`\n${lastOf(it, 20).map((l) => `    ${l}`).join('\n')}`);
      throw new Fail('run', w.project.runFailed(project.run!), { why: w.project.runFailedWhy });
    }
  }
  if (project.how === 'run' && !existsSync(project.out))
    throw new Fail('build.none', flags.run === false ? w.project.notExported(path.relative(cwd, project.out) || '.') : w.project.runLeft(project.run!, path.relative(cwd, project.out) || '.'), { why: w.project.runLeftWhy });
  const builder = builderOf(project, { maps }, w);
  try {
    const built = await builder.build();
    const wrong = built.problems.filter((p) => p.level === 'error');
    if (wrong.length || !built.manifest) {
      sayProblems(built.problems, out);
      throw new Fail('build', w.build.failed(wrong.length));
    }
    return { project, built };
  } finally {
    await builder.close();
  }
}

export async function build(run: Run): Promise<number> {
  const { out, w, flags, cwd, lang, me } = run;
  const { project, built, findings } = await findingsOf(run);
  const to = typeof flags.out === 'string' ? path.resolve(cwd, flags.out) : project.out;
  // A package that is already a folder has nothing to be written, unless it is wanted elsewhere.
  if (to !== project.root && (project.how !== 'folder' || to !== project.out)) {
    // A folder of the project is for this. One that somebody names may have anything in it.
    if (to !== project.out && hasOthers(to)) throw new Fail('out', w.build.notEmpty(path.relative(cwd, to) || '.'), { why: w.build.notEmptyWhy, code: EXIT.misuse });
    putPackage(built.files, to);
  }
  const errors = findings.filter((f) => f.level === 'error').length;
  const where = path.relative(cwd, to) || '.';
  out.answer({
    ok: !errors,
    id: built.manifest!.id,
    release: built.manifest!.release,
    out: to,
    hash: treeHash(built.files.values()),
    size: weightOf(built.files.values()),
    files: built.files.size,
    findings,
  });
  out.say(`\n  ${out.ink.bold(String(built.manifest!.name ?? ''))} ${String(built.manifest!.release ?? '')}`);
  out.say(`  ${where}  ${out.ink.soft(`${w.build.files(built.files.size)}, ${bytes(weightOf(built.files.values()), lang)}`)}`);
  if (findings.length) sayFindings(findings, run, { project });
  else out.say(`\n  ${w.check.clean}  ${out.ink.violet(`${me} submit`)}\n`);
  return errors ? EXIT.wrong : EXIT.ok;
}
