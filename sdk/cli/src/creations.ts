import { KINDS, type Finding, type Kind } from './types.ts';

/** What the server says of a creation and its versions (contract, 4.4), read as somebody else's word. */
export const STATES = ['checking', 'review', 'approved', 'public', 'testing', 'refused', 'withdrawn', 'replaced', 'off', 'expired'] as const;
export type State = (typeof STATES)[number];
export type Version = {
  build: string;
  release: string;
  channel: 'public' | 'beta' | 'dev';
  state: State;
  hash: string;
  size: number;
  permissions: string[];
  network: string[];
  ageRating: string;
  notes: string;
  reason: string;
  sentAt: string;
  decidedAt: string | null;
  publishedAt: string | null;
  expiresAt: string | null;
  /** Its files are still there, so that it can be published again. */
  kept: boolean;
};
export type Mine = {
  id: string;
  kind: Kind;
  name: string;
  listed: boolean;
  off: boolean;
  offReason: string;
  versions: Version[];
  counts: { users: number; testers: number; invited: number; errors: number; feedback: number };
};

type Raw = Record<string, unknown>;
export const objectOf = (v: unknown): Raw => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Raw) : {});
const text = (v: unknown, most = 4000): string => (typeof v === 'string' ? v.slice(0, most) : '');
const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
const when = (v: unknown): string | null => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v : null);
const words = (v: unknown): string[] => (Array.isArray(v) ? v.filter((it): it is string => typeof it === 'string').slice(0, 100) : []);
/** A list goes under `items`, or under its own name. */
export const listOf = (raw: unknown, ...names: string[]): Raw[] => {
  const all = objectOf(raw);
  const list = ['items', ...names].map((n) => all[n]).find(Array.isArray) as unknown[] | undefined;
  return (list ?? []).slice(0, 1000).map(objectOf);
};

export function readVersion(raw: unknown): Version | null {
  const v = objectOf(raw);
  const build = text(v.build, 64);
  const release = text(v.release, 32);
  if (!build || !release) return null;
  return {
    ...{
      build,
      release,
      hash: text(v.hash, 64),
      size: count(v.size),
      permissions: words(v.permissions),
      network: words(v.network),
      ageRating: text(v.age_rating, 8),
    },
    channel: v.channel === 'beta' || v.channel === 'dev' ? v.channel : 'public',
    state: STATES.includes(v.state as State) ? (v.state as State) : 'checking',
    ...{ notes: text(v.notes), reason: text(v.reason) },
    sentAt: when(v.created_at) ?? when(v.sent_at) ?? '',
    ...{ decidedAt: when(v.decided_at), publishedAt: when(v.published_at), expiresAt: when(v.expires_at), kept: v.kept !== false },
  };
}
export function readMine(raw: unknown): Mine | null {
  const m = objectOf(raw);
  const id = text(m.id, 100);
  if (!id || !KINDS.includes(m.kind as Kind)) return null;
  const c = objectOf(m.counts);
  return {
    ...{ id, kind: m.kind as Kind, name: text(m.name, 80) || id, listed: m.listed !== false, off: m.off === true, offReason: text(m.off_reason) },
    versions: (Array.isArray(m.versions) ? m.versions : []).slice(0, 100).flatMap((v) => readVersion(v) ?? []),
    counts: {
      users: count(c.users ?? m.users),
      testers: count(c.testers),
      invited: count(c.invited),
      errors: count(c.errors),
      feedback: count(c.feedback),
    },
  };
}
export const readFindings = (raw: unknown): Finding[] =>
  (Array.isArray(raw) ? raw : []).map(objectOf).flatMap((f): Finding[] => {
    const both = (v: unknown) => ({ pt: text(objectOf(v).pt), en: text(objectOf(v).en) });
    if (typeof f.rule !== 'string') return [];
    const level = f.level === 'error' || f.level === 'warning' ? f.level : 'hint';
    return [{ rule: f.rule.slice(0, 80), level, path: text(f.path, 300), line: count(f.line), message: both(f.message), fix: both(f.fix) }];
  });

const numbersOf = (release: string): number[] => release.split('.').map((n) => Number(n) || 0);
/** Below zero when the first comes before the second. */
export function byRelease(a: string, b: string): number {
  const [x, y] = [numbersOf(a), numbersOf(b)];
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
  return 0;
}
/** The next one after it, with the last number one higher. */
export const after = (release: string): string => {
  const [a, b, c] = numbersOf(release);
  return `${a ?? 0}.${b ?? 0}.${(c ?? 0) + 1}`;
};
/** What people have now: the one in the gallery. */
export const publicOf = (m: Mine | null): Version | undefined => m?.versions.find((v) => v.state === 'public');
/** The highest that was ever in the gallery. The next one has to pass it. */
export const highestOf = (m: Mine | null): Version | undefined =>
  m?.versions.filter((v) => v.publishedAt).sort((a, b) => byRelease(b.release, a.release))[0];
