import { countryOf, countryOfDigits } from '@/data/countries';

/** A number as it is written in the app: the country, and the rest the way the person types it. */
export type PhoneEntry = { country: string; number: string };

/**
 * What was typed or pasted. With the country's code in it (`+351 912…`,
 * `00351 912…`) that country is chosen, and the code leaves the field.
 */
export function readPhone(text: string, country: string): PhoneEntry {
  const coded = /^\s*(?:\+|00)([\s\S]*)$/.exec(text)?.[1].replace('(0)', '');
  const found = coded ? countryOfDigits(coded.replace(/\D/g, ''), country) : null;
  if (!coded || !found) return { country, number: text };
  let left = found.dial.length;
  let at = 0;
  for (; left > 0; at++) if (/\d/.test(coded[at])) left--;
  return { country: found.iso, number: coded.slice(at).replace(/^\D+/, '') };
}

/**
 * As the server takes it, `+244923456789`, or null while it is not a number
 * yet. A zero typed at the start stays: accounts are found by the exact number
 * they were made with.
 */
export function toE164({ country, number }: PhoneEntry): string | null {
  // A code that no country has.
  if (/^\s*(\+|00)/.test(number) || /[^\d\s().\-/]/.test(number)) return null;
  const whole = `+${countryOf(country).dial}${number.replace(/\D/g, '')}`;
  return /^\+[1-9]\d{7,14}$/.test(whole) ? whole : null;
}

/** The end of a number, for whoever knows it: `+244 ··· 789`. */
export function hintOf(e164: string): string {
  const it = countryOfDigits(e164.replace(/\D/g, ''), '');
  return `+${it?.dial ?? ''} ··· ${e164.slice(-3)}`;
}

/** To be read by the person. */
export function showPhone({ country, number }: PhoneEntry): string {
  return `+${countryOf(country).dial} ${number.trim()}`;
}
