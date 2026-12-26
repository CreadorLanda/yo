import { host } from './host.ts';
import { Icon } from './icon.tsx';
import { Code } from './panel/code.tsx';
import { openFile } from './panel/console.tsx';
import { use } from './store.ts';
import { BrokenThread } from './thread.tsx';
import { useWords } from './words/index.ts';

const LINE = [
  [20, 420],
  [180, 560],
  [360, 640],
  [520, 640],
  [700, 540],
  [980, 300],
] as const;

/** It does not build: what is wrong and where, over the phones, which go on with the last one that did. */
export function ProblemCard() {
  const w = useWords();
  const { problems, round } = use(host, (h) => h);
  const errors = problems.filter((p) => p.level === 'error');
  const [first] = errors;
  if (!first) return null;
  return (
    <div className="problem" role="alert">
      <div className="problem-card">
        <div className="problem-thread" aria-hidden>
          <BrokenThread line={LINE} w={132} h={44} />
        </div>
        <h2>{w.problem.title}</h2>
        <p className="wrong">{first.text}</p>
        {first.notes?.map((n) => (
          <p key={n}>{n}</p>
        ))}
        {first.file ? (
          <button type="button" className="place" onClick={() => void openFile(first.file!, first.line ?? 1, first.column)}>
            <Icon name="pencil" size={15} />
            {first.file}
            {first.line ? `:${first.line}` : ''}
          </button>
        ) : null}
        {first.around ? <Code lines={first.around} line={first.line ?? 0} column={first.column} length={first.length} /> : null}
        {errors.length > 1 ? <p>{w.problem.more(errors.length - 1)}</p> : null}
        {round ? <p className="old">{w.problem.old}</p> : null}
      </div>
    </div>
  );
}
