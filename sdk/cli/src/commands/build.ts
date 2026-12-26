import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { builderOf, type Built } from '../build.ts';
import { EXIT, Fail } from '../fail.ts';
import { treeHash, weightOf } from '../files.ts';
import { bytes } from '../say.ts';
import { openProject, type Project } from '../project.ts';
import type { Run } from '../run.ts';
import { findingsOf } from './check.ts';
import { sayFindings } from './say-findings.ts';
import { sayProblems } from './say-problems.ts';

/** Puts a project together as it goes to the server: small, and without anything of this computer in it. */
export async function buildFor(
  { args, cwd, w, out }: Run,
  { asked = args[0], maps = false }: { asked?: string; maps?: boolean } = {},
): Promise<{ project: Project; built: Built }> {
  const project = openProject(asked, cwd, w);
  if (project.how === 'run' && !existsSync(project.out))
    throw new Fail('build.none', w.project.notExported(path.relative(cwd, project.out) || '.'), { why: w.project.exportWith(project.run!) });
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
    if (project.how === 'build' || to !== project.out) rmSync(to, { recursive: true, force: true });
    for (const f of built.files.values()) {
      const file = path.join(to, f.path);
      mkdirSync(path.dirname(file), { recursive: true });
      if (f.from && f.from !== file) cpSync(f.from, file);
      else if (!f.from) writeFileSync(file, f.read());
    }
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
