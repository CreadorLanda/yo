/** One part of the terms: a paragraph, or a list of points. */
export type TermsBlock = string | string[];

export type TermsText = {
  title: string;
  intro: string;
  sections: { title: string; body: TermsBlock[] }[];
};

/**
 * The version in force: the day these terms took effect.
 *
 * Changing it asks everybody again, so it moves only when the terms change in
 * a way that matters, not for a comma. The server keeps the list of versions
 * it accepts (server/internal/modules/terms/model.go): the new one goes there
 * in the same change.
 */
export const TERMS_VERSION = '2026-12-26';

/** What this phone remembers about the terms. */
export type Acceptance = {
  version: string;
  /** Whose it is. Nobody's yet when accepted before signing in. */
  userId: string | null;
  /** The server has it on that account. */
  sent: boolean;
};

/**
 * Whether the terms have to be asked for now.
 *
 * Signed out, an acceptance left on the phone will do: either it was just given,
 * or it belongs to whoever is about to sign back in. Once somebody signs in, it
 * has to be theirs.
 */
export function termsNeeded(a: Acceptance | null, userId: string | null): boolean {
  if (!a || a.version !== TERMS_VERSION) return true;
  return !!userId && !!a.userId && a.userId !== userId;
}

/** Reads what was stored. Anything that is not an acceptance is none. */
export function parseAcceptance(raw: string | null): Acceptance | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<Acceptance> | null;
    if (!v || typeof v.version !== 'string') return null;
    return {
      version: v.version,
      userId: typeof v.userId === 'string' ? v.userId : null,
      sent: v.sent === true,
    };
  } catch {
    return null;
  }
}

/** `2026-12-26` as a day, read as written: no time zone moves it to the day before. */
export function termsDate(version: string, locale: string): string {
  const [y, m, d] = version.split('-').map(Number);
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}
