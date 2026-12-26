import { host } from '../host.ts';
import { Icon } from '../icon.tsx';
import type { Finding } from '../../src/types.ts';
import { use } from '../store.ts';
import { ui } from '../ui.ts';
import { useWords } from '../words/index.ts';
import { Code } from './code.tsx';
import { Empty, openFile } from './console.tsx';

const LEVELS = ['error', 'warning', 'hint'] as const;
const ICONS = { error: 'wrong', warning: 'warning', hint: 'hint' } as const;

/** Where a finding points, in the project and not in what was put together from it. */
function usePlace(): (f: Finding) => { file: string; line: number } | null {
  const { project } = use(host, (h) => h);
  const from = project.manifest.includes('/') ? project.manifest.slice(0, project.manifest.lastIndexOf('/') + 1) : '';
  return (f) => (f.library ? null : f.spot ? { file: f.spot.file, line: f.spot.line } : f.path ? { file: from + f.path, line: f.line } : null);
}

/** What the server would say, as it is written: with the very code of the server. */
export function Check() {
  const w = useWords();
  const findings = use(host, (h) => h.findings);
  const lang = use(ui, (u) => u.lang);
  const place = usePlace();
  if (!findings) return <Empty title={w.check.looking} />;
  const groups = LEVELS.map((level) => ({ level, all: findings.filter((f) => f.level === level) })).filter((g) => g.all.length);
  return (
    <div className="scroll check">
      {groups.some((g) => g.level === 'error') ? null : (
        <div className="clean">
          <Icon name="check" size={20} />
          <div>
            <h3>{w.check.clean}</h3>
            <p>{w.check.cleanMore}</p>
          </div>
        </div>
      )}
      {groups.map(({ level, all }) => (
        <section key={level}>
          <h3>{w.check.levels[level]}</h3>
          {all.map((f, i) => {
            const at = place(f);
            return (
              <article key={`${f.rule}${f.path}${f.line}${i}`} className={`finding ${level}`}>
                <Icon name={ICONS[level]} size={18} />
                <div>
                  <p>{f.message[lang]}</p>
                  {f.fix[lang] ? <p className="fix">{f.fix[lang]}</p> : null}
                  {f.spot?.around ? <Code lines={f.spot.around} line={f.spot.line} /> : null}
                  {f.library ? <p className="fix">{w.check.library(f.library)}</p> : null}
                  {at ? (
                    <button type="button" className="place" onClick={() => void openFile(at.file, at.line || 1)}>
                      {at.file}
                      {at.line ? `:${at.line}` : ''}
                    </button>
                  ) : null}
                </div>
              </article>
            );
          })}
        </section>
      ))}
    </div>
  );
}
