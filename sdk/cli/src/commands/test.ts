import path from 'node:path';
import { NoChrome } from '../chrome/browser.ts';
import { EXIT, Fail } from '../fail.ts';
import { wrap } from '../out.ts';
import { MOD_FILE, openProject } from '../project.ts';
import type { Run } from '../run.ts';
import { seconds } from '../say.ts';
import { NotBuilt, Play } from '../play/play.ts';
import { isOfWorld, runNodeTests } from '../test/mods.ts';
import { runTests, testFiles, type Result } from '../test/run.ts';
import { sayProblems } from './say-problems.ts';

export async function test(run: Run): Promise<number> {
  const { args, flags, out, w, lang, cwd } = run;
  const { ink } = out;
  const project = openProject(typeof flags.in === 'string' ? flags.in : undefined, cwd, w);
  const files = testFiles(project.root, args);
  if (!files.length) throw new Fail('test.none', args.length ? w.test.noneNamed(args.join(' ')) : w.test.none, { why: w.test.noneWhy });

  const began = Date.now();
  let last = '';
  const told = (r: Result) => {
    if (r.file !== last) out.say(`${last ? '\n' : ''}  ${ink.bold((last = r.file))}`);
    const mark = { passed: ink.gold('◆'), failed: ink.red('✕'), skipped: ink.soft('◇') }[r.how];
    out.say(`    ${mark} ${r.how === 'skipped' ? ink.soft(r.name) : r.name}${r.how === 'skipped' ? '' : `  ${ink.soft(seconds(r.ms, lang))}`}`);
    if (r.how === 'failed') sayFailure(r, run, project.root);
  };
  const only = typeof flags.only === 'string' ? flags.only : undefined;
  // The phones of a mod need no browser, and neither do those of a world with no screen.
  const isMod = path.basename(project.manifest) === MOD_FILE;
  const alone = isMod ? files : files.filter(isOfWorld);
  const played = files.filter((f) => !alone.includes(f));
  let first: Result[] = [];
  if (alone.length) {
    out.say();
    first = await runNodeTests({ root: project.root, files: alone, only, told });
  }
  if (!played.length) return sum(first, began, run);
  const play = await Play.open({ project, lang, w, show: !!flags.show, still: true }).catch((e: unknown) => {
    if (e instanceof NotBuilt) {
      sayProblems(e.problems, out);
      throw new Fail('build', w.build.failed(e.problems.length));
    }
    if (e instanceof NoChrome) throw new Fail('chrome', w.test.noChrome, { why: w.test.noChromeWhy });
    throw e;
  });
  let results: Result[];
  try {
    out.say();
    results = await runTests(play, {
      root: project.root,
      files: played,
      w,
      update: !!flags.update,
      only,
      begins: (_, name) => out.now(`    ${ink.gold('◈')} ${name}`),
      told,
    });
  } finally {
    await play.close();
  }
  return sum([...first, ...results], began, run);
}

function sum(results: readonly Result[], began: number, { out, w, lang }: Run): number {
  const { ink } = out;
  const count = (how: Result['how']) => results.filter((r) => r.how === how).length;
  const [passed, failed, skipped] = [count('passed'), count('failed'), count('skipped')];
  out.answer({ ok: !failed, passed, failed, skipped, ms: Date.now() - began, tests: results });
  const all = [
    passed ? w.test.passed(passed) : '',
    failed ? ink.red(w.test.failed(failed)) : '',
    skipped ? ink.soft(w.test.skipped(skipped)) : '',
  ].filter(Boolean);
  out.say(`\n  ${all.join('  ')}  ${ink.soft(seconds(Date.now() - began, lang))}\n`);
  return failed ? EXIT.wrong : EXIT.ok;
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
