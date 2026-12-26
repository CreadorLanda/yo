import { en } from './en';
import type { TermsText } from './model';
import { pt } from './pt';

export function termsText(locale: string): TermsText {
  return locale === 'pt' ? pt : en;
}

const DOCS = 'https://github.com/CreadorLanda/yo/blob/main/docs';

/** The privacy policy, in the language the app is in. */
export function privacyPolicyUrl(locale: string): string {
  return `${DOCS}/${locale === 'pt' ? 'pt/' : ''}security/privacy-policy.md`;
}
