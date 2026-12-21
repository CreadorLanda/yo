import type { Verification } from '@/data/api/auth';

export type BadgeKind = Exclude<Verification, 'none'>;

const KINDS: readonly BadgeKind[] = ['verified', 'brand', 'institution', 'official'];

/**
 * The badge to draw, or null for none.
 *
 * `verification` is the kind; servers before badges send only the yes/no
 * `verified` (channels and bots), which reads as the plain blue badge. A
 * kind this app does not know yet is drawn as nothing rather than guessed.
 */
export function badgeKind(
  source: { verification?: string | null; verified?: boolean } | null | undefined,
): BadgeKind | null {
  if (!source) return null;
  const v = source.verification;
  if (v && (KINDS as readonly string[]).includes(v)) return v as BadgeKind;
  if (v) return null;
  return source.verified ? 'verified' : null;
}
