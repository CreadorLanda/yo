import { ask } from '../host.ts';
import { use } from '../store.ts';
import { now, say, work, writeOver } from './work.ts';
import { useWorldWords } from './words.ts';

/** The file was left broken by somebody else. Nothing is written over it until whoever builds says so. */
export function Problem() {
  const w = useWorldWords();
  use(work, (s) => s.version);
  const { doc, file } = now();
  if (!doc.broken) return null;
  const { line } = doc.broken;
  return (
    <div className="w-broken" role="alert">
      <strong>{w.brokenFile}</strong>
      <p>
        {say(doc.broken.message)} {w.brokenMore}
      </p>
      <div className="w-row">
        <button type="button" className="tool" onClick={() => void ask('edit', { file, line, column: 1 }).catch(() => {})}>
          {w.openFile}
        </button>
        <button type="button" className="primary" onClick={() => void writeOver()}>
          {w.writeOver}
        </button>
      </div>
    </div>
  );
}
