/** A few lines of somebody's code, with the one that matters marked and the place in it pointed at. */
export function Code({
  lines,
  line,
  column,
  length = 0,
}: {
  lines: readonly { line: number; text: string }[];
  line: number;
  column?: number;
  length?: number;
}) {
  // What they are all moved in by says nothing here, and takes room from the rest.
  const least = Math.min(...lines.filter((l) => l.text.trim()).map((l) => /^\s*/.exec(l.text)![0].length));
  const wide = String(lines.at(-1)?.line ?? 0).length;
  const cut = Number.isFinite(least) ? least : 0;
  return (
    <pre className="code">
      {lines.map((l) => {
        const text = l.text.slice(cut).replaceAll('\t', '  ');
        const at = l.line === line && column !== undefined ? Math.max(0, column - 1 - cut) : -1;
        // Without being told how long it is, the whole word.
        const long = length || /^[\w$]*/.exec(text.slice(Math.max(0, at)))![0].length || 1;
        return (
          <div key={l.line} className={l.line === line ? 'here' : undefined}>
            <i>{String(l.line).padStart(wide)}</i>
            {at >= 0 ? (
              <span>
                {text.slice(0, at)}
                <mark>{text.slice(at, at + long) || ' '}</mark>
                {text.slice(at + long)}
              </span>
            ) : (
              <span>{text || ' '}</span>
            )}
          </div>
        );
      })}
    </pre>
  );
}
