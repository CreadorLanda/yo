import { use } from '../../store.ts';
import { useWords } from '../../words/index.ts';
import { addressOf, design, put } from './design.ts';

const inFile = (raw: Record<string, unknown>, path: readonly string[]): string => {
  const it = path.reduce<unknown>((at, key) => (typeof at === 'object' && at !== null ? (at as Record<string, unknown>)[key] : undefined), raw);
  return typeof it === 'string' ? it : '';
};

/** One of the pictures of the package, for a place of the theme that takes one. */
export function Pictures({ path, name }: { path: readonly string[]; name: string }) {
  const w = useWords();
  const { raw, pictures } = use(design, (d) => d);
  const now = inFile(raw, path);
  if (!pictures.length && !now) return <p className="painting-none">{w.design.noPictures}</p>;
  return (
    <label className="picture">
      {now ? <img src={addressOf(now)} alt="" /> : <i />}
      <span>{name}</span>
      <select value={now} onChange={(e) => put({ path, value: e.target.value || undefined })}>
        <option value="">{w.design.none}</option>
        {[...new Set([...pictures, ...(now ? [now] : [])])].map((p) => (
          <option key={p} value={p}>
            {p.replace(/^resources\//, '')}
          </option>
        ))}
      </select>
    </label>
  );
}
