import { ask } from '../host.ts';
import { use } from '../store.ts';
import { allow, now, say, work, writeOver } from './work.ts';
import { useWorldWords } from './words.ts';

/** The file was left broken by somebody else. Nothing is written over it until whoever builds says so. */
export function Problem() {
  const w = useWorldWords();
  use(work, (s) => s.version);
  const { doc, file } = now();
  const wrong = doc.broken ?? doc.asks;
  if (!wrong) return null;
  const { line } = wrong;
  return (
    <div className="w-broken" role="alert">
      <strong>{doc.broken ? w.brokenFile : w.asksFile}</strong>
      <p>
        {say(wrong.message)} {doc.broken ? w.brokenMore : w.asksMore}
      </p>
      <div className="w-row">
        <button type="button" className="tool" onClick={() => void ask('edit', { file, line, column: 1 }).catch(() => {})}>
          {w.openFile}
        </button>
        <button type="button" className="primary" onClick={() => (doc.broken ? void writeOver() : allow())}>
          {doc.broken ? w.writeOver : w.asksYes}
        </button>
      </div>
    </div>
  );
}
