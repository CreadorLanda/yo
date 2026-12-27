import path from 'node:path';
import { NoChrome } from '../chrome/browser.ts';
import { EXIT, Fail } from '../fail.ts';
import { wrap } from '../out.ts';
import { kindOf, MOD_FILE, openProject, readManifest } from '../project.ts';
import type { Run } from '../run.ts';
import { seconds } from '../say.ts';
import { NotBuilt, Play } from '../play/play.ts';
import { runAll } from '../test/all.ts';
import { testFiles, type Result } from '../test/run.ts';
import { sayProblems } from './say-problems.ts';

export async function test(run: Run): Promise<number> {
  const { args, flags, out, w, lang, cwd } = run;
  const { ink } = out;
  const project = openProject(typeof flags.in === 'string' ? flags.in : undefined, cwd, w);
  const kind = kindOf(project.manifest, path.basename(project.manifest) === MOD_FILE ? readManifest(project.manifest, project.root, w) : null);
  const files = testFiles(project.root, args);
  if (!files.length) {
    if (args.length) throw new Fail('test.none', w.test.noneNamed(args.join(' ')), { why: w.test.noneWhy[kind] });
    // The check says of these two all that has to be so. What a test adds is for whoever wants it.
    if (kind === 'theme' || kind === 'filter') {
      out.answer({ ok: true, none: true, passed: 0, failed: 0, skipped: 0, ms: 0, tests: [] });
      out.say(`\n  ${w.test.nothing}\n  ${ink.soft(wrap(w.test.noneWhy[kind], out.width - 4, '  '))}\n`);
      return EXIT.ok;
    }
    throw new Fail('test.none', w.test.none, { why: w.test.noneWhy[kind] });
  }

  const began = Date.now();
  let last = '';
  const told = (r: Result) => {
    if (r.file !== last) out.say(`${last ? '\n' : ''}  ${ink.bold((last = r.file))}`);
    const mark = { passed: ink.gold('◆'), failed: ink.red('✕'), skipped: ink.soft('◇') }[r.how];
    out.say(`    ${mark} ${r.how === 'skipped' ? ink.soft(r.name) : r.name}${r.how === 'skipped' ? '' : `  ${ink.soft(seconds(r.ms, lang))}`}`);
    for (const l of (r.said ?? []).flatMap((s) => s.split('\n'))) out.say(`      ${ink.soft(l)}`);
    if (r.how === 'failed') sayFailure(r, run, project.root);
  };
  let play: Play | null = null;
  try {
    out.say();
    const results = await runAll({
      project,
      files,
      w,
      update: !!flags.update,
      only: typeof flags.only === 'string' ? flags.only : undefined,
      table: async () => (play = await Play.open({ project, lang, w, show: !!flags.show, still: true })),
      begins: (_, name) => out.now(`    ${ink.gold('◈')} ${name}`),
      told,
    });
    return sum(results, began, run);
  } catch (e) {
    if (e instanceof NotBuilt) {
      sayProblems(e.problems, out);
      throw new Fail('build', w.build.failed(e.problems.length));
    }
    if (e instanceof NoChrome) throw new Fail('chrome', w.test.noChrome, { why: w.test.noChromeWhy });
    throw e;
  } finally {
    await (play as Play | null)?.close();
  }
}

function sum(results: readonly Result[], began: number, { out, w, lang }: Run): number {
  const { ink } = out;
  const count = (how: Result['how']) => results.filter((r) => r.how === how).length;
  const [passed, failed, skipped] = [count('passed'), count('failed'), count('skipped')];
  // Nothing that ran is not the same as everything being right.
  const none = !passed && !failed;
  out.answer({ ok: !failed && !none, passed, failed, skipped, ms: Date.now() - began, tests: results });
  const all = [
    none ? ink.red(w.test.zero) : '',
    passed ? w.test.passed(passed) : '',
    failed ? ink.red(w.test.failed(failed)) : '',
    skipped ? ink.soft(w.test.skipped(skipped)) : '',
  ].filter(Boolean);
  out.say(`\n  ${all.join('  ')}  ${ink.soft(seconds(Date.now() - began, lang))}\n`);
  return failed || none ? EXIT.wrong : EXIT.ok;
}

/** What was expected, where in the test, what was on the screens, and what the game itself said. */
function sayFailure(r: Result, { out, w }: Run, root: string): void {
  const { ink } = out;
  const { message, spot } = r.error!;
  out.say(`\n      ${wrap(message, out.width - 8, '      ')}`);
  if (spot) {
    out.say(`      ${ink.violet(`${spot.file}:${spot.line}`)}`);
    const wide = String(spot.around?.at(-1)?.line ?? 0).length;
    for (const l of spot.around ?? []) {
      const here = l.line === spot.line;
      out.say(`      ${here ? ink.red('>') : ' '} ${ink.soft(String(l.line).padStart(wide))}  ${here ? l.text : ink.soft(l.text)}`);
    }
  }
  if (r.picture) out.say(`\n      ${ink.soft(w.test.picture)}  ${path.relative(root, r.picture)}`);
  for (const l of r.console ?? []) {
    const at = l.at ? ink.soft(`  ${l.at.file}:${l.at.line}`) : '';
    out.say(`      ${ink.soft(l.who || w.test.console)}  ${l.level === 'error' ? ink.red(l.text.split('\n')[0]) : l.text.split('\n')[0]}${at}`);
  }
  out.say();
}
