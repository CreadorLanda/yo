import en from '@/i18n/locales/en';
import pt from '@/i18n/locales/pt';

let lang: 'pt' | 'en' = 'en';
export const speak = (next: 'pt' | 'en'): void => void (lang = next);
export const getLocale = (): string => lang;
export function t(scope: string, options: Record<string, unknown> = {}): string {
  let at: unknown = lang === 'pt' ? pt : en;
  for (const part of scope.split('.')) at = (at as Record<string, unknown> | undefined)?.[part];
  return typeof at === 'string' ? at.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(options[k] ?? '')) : scope;
}
